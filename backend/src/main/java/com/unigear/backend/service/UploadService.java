package com.unigear.backend.service;

import com.unigear.backend.dao.UploadedFileDao;
import com.unigear.backend.dto.response.UploadResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.UploadedFile;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.UUID;

/**
 * Product images uploaded by sellers. Checks, in order: not empty, at most 5 MB, the first bytes are a JPEG or PNG
 * signature (the file name and the Content-Type sent by the browser are not trusted), and Java's image reader can
 * read the header (a renamed or broken file is refused). Files get a random name in uploads/images/ and are
 * served at /unigear/uploads/images/{name}; the owner is kept in the uploaded_files table.
 */
@Service
public class UploadService {
    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final long MAX_PIXELS = 40_000_000L;   // refuses "decompression bombs" (tiny file, huge image)

    private final UploadedFileDao fileDao;
    private final Path imageDir;
    private final String urlPrefix;

    public UploadService(UploadedFileDao fileDao,
                         @Value("${uploads.dir:uploads}") String uploadsDir,
                         @Value("${server.servlet.context-path:}") String contextPath) throws IOException {
        this.fileDao = fileDao;
        this.imageDir = Paths.get(uploadsDir, "images").toAbsolutePath().normalize();
        Files.createDirectories(imageDir);
        this.urlPrefix = contextPath + "/uploads/images/";
    }

    /** Folder that WebConfig serves at /uploads/images/ */
    public Path getImageDir() {
        return imageDir;
    }

    @Transactional
    public UploadResponse storeImage(Long ownerId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new AppException(HttpStatus.BAD_REQUEST, "The file is empty");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new AppException(HttpStatus.CONTENT_TOO_LARGE, "File is too large: the limit is 5 MB");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        String contentType = detectImageType(bytes);
        if (contentType == null) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Only JPEG or PNG images are allowed");
        }
        int[] size = readDimensions(bytes);

        UploadedFile f = new UploadedFile();
        f.setOwnerId(ownerId);
        f.setFileName(UUID.randomUUID() + (contentType.equals("image/png") ? ".png" : ".jpg"));
        f.setContentType(contentType);
        f.setSizeBytes(bytes.length);
        f.setWidth(size[0]);
        f.setHeight(size[1]);
        f.setFileId(fileDao.insert(f));
        try {   // row first, file second: if writing fails, the exception rolls the row back
            Files.write(imageDir.resolve(f.getFileName()), bytes, StandardOpenOption.CREATE_NEW);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return toResponse(fileDao.findById(f.getFileId()));
    }

    public List<UploadResponse> listMine(Long ownerId) {
        List<UploadResponse> result = new ArrayList<>();
        for (UploadedFile f : fileDao.findByOwnerId(ownerId)) {
            result.add(toResponse(f));
        }
        return result;
    }

    // Only the owner can delete (others get 404), and not while a product or variant still shows the image
    @Transactional
    public void delete(Long ownerId, Long fileId) {
        UploadedFile f = fileDao.findById(fileId);
        if (f == null || !f.getOwnerId().equals(ownerId)) {
            throw new AppException(HttpStatus.NOT_FOUND, "Image not found");
        }
        if (fileDao.isUsed(urlPrefix + f.getFileName())) {
            throw new AppException(HttpStatus.CONFLICT, "This image is used by a product. Change the product image first");
        }
        fileDao.delete(fileId);
        try {
            Files.deleteIfExists(imageDir.resolve(f.getFileName()));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    // Ownership: an uploaded image (our /uploads/images/ URL) may only be used by the seller who uploaded it.
    // Other URLs (seed images, empty) are left alone.
    public void requireUsableImage(Long ownerId, String url) {
        if (url == null || url.isBlank() || !url.startsWith(urlPrefix)) {
            return;
        }
        UploadedFile f = fileDao.findByFileName(url.substring(urlPrefix.length()));
        if (f == null || !f.getOwnerId().equals(ownerId)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Use an image that you uploaded yourself");
        }
    }

    // JPEG starts with FF D8 FF, PNG with 89 50 4E 47 0D 0A 1A 0A ("magic numbers")
    private static String detectImageType(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};
        if (b.length >= png.length) {
            for (int i = 0; i < png.length; i++) {
                if (b[i] != png[i]) {
                    return null;
                }
            }
            return "image/png";
        }
        return null;
    }

    // Reads only the header (width, height): proves the file is a real image without decoding all pixels
    private static int[] readDimensions(byte[] bytes) {
        try (ImageInputStream in = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(in);
            if (!readers.hasNext()) {
                throw new AppException(HttpStatus.BAD_REQUEST, "The file is not a valid image");
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(in);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width <= 0 || height <= 0) {
                    throw new AppException(HttpStatus.BAD_REQUEST, "The file is not a valid image");
                }
                if ((long) width * height > MAX_PIXELS) {
                    throw new AppException(HttpStatus.BAD_REQUEST, "Image is too large: at most 40 megapixels");
                }
                return new int[]{width, height};
            } finally {
                reader.dispose();
            }
        } catch (IOException e) {
            throw new AppException(HttpStatus.BAD_REQUEST, "The file is not a valid image");
        }
    }

    private UploadResponse toResponse(UploadedFile f) {
        UploadResponse r = new UploadResponse();
        r.setFileId(f.getFileId());
        r.setUrl(urlPrefix + f.getFileName());
        r.setContentType(f.getContentType());
        r.setSizeBytes(f.getSizeBytes());
        r.setWidth(f.getWidth());
        r.setHeight(f.getHeight());
        r.setCreatedAt(f.getCreatedAt());
        return r;
    }
}
