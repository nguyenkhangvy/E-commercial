# API tests for product image upload (backend on localhost:8081 started from backend/, seed loaded).
# Needs Pillow (pip install pillow) to make real test images, the `mysql` client on PATH and MYSQL_PWD.
# Usage (Git Bash, from the repository root):  MYSQL_PWD=<db password> python docs/planning/api-test-upload.py
# Test images and the test product are removed at the end.
import io, json, os, subprocess, sys, uuid, urllib.request, urllib.error, http.cookiejar
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
HOST = 'http://localhost:8081'
B = HOST + '/unigear/api/v1'
UPLOAD_DIR = os.path.join('backend', 'uploads', 'images')


def sql(statement):
    try:
        out = subprocess.run(['mysql', '--default-character-set=utf8mb4', '-u' + os.environ.get('DB_USERNAME', 'unigear_dev'),
                              '-N', '-B', '-e', statement, 'unigear'], capture_output=True, text=True, encoding='utf-8')
    except FileNotFoundError:
        sys.exit('`mysql` is not on PATH. Add the MySQL bin folder to PATH and run again.')
    if out.returncode != 0:
        sys.exit('SQL failed: ' + out.stderr.strip())
    return out.stdout.strip()


def client():
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def send(c, req):
    try:
        r = c.open(req); raw = r.read(); return r.status, raw, r.headers
    except urllib.error.HTTPError as e:
        return e.code, e.read(), e.headers


def call(c, method, path, body=None):
    req = urllib.request.Request(B + path, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json'})
    code, raw, _ = send(c, req)
    return code, (json.loads(raw) if raw.strip() else None)


def upload(c, data, filename='photo.png', content_type='image/png', field='file'):
    boundary = 'unigear' + uuid.uuid4().hex
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="{field}"; filename="{filename}"\r\n'
            f'Content-Type: {content_type}\r\n\r\n').encode() + data + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request(B + '/uploads/images', method='POST', data=body,
                                 headers={'Content-Type': f'multipart/form-data; boundary={boundary}'})
    code, raw, _ = send(c, req)
    try:
        return code, json.loads(raw) if raw.strip() else None
    except ValueError:
        return code, None


def image_bytes(fmt, size):
    buf = io.BytesIO(); Image.new('RGB', size, (242, 107, 29)).save(buf, fmt); return buf.getvalue()


def login(email):
    c = client(); call(c, 'POST', '/sessions', {'email': email, 'password': 'Demo123!'}); return c


ok = fail = 0
def check(label, got, expect):
    global ok, fail
    good = got == expect; ok += good; fail += not good
    print(('PASS' if good else 'FAIL'), f'{label}: {got}' + ('' if good else f'   (expected {expect})'))


PNG, JPG = image_bytes('PNG', (64, 48)), image_bytes('JPEG', (32, 32))
s1, s2, c1, anon = login('seller1@unigear.test'), login('seller2@unigear.test'), login('customer1@unigear.test'), client()
files, product = [], None
try:
    print('--- Quyền ---')
    check('chưa đăng nhập -> 401', upload(anon, PNG)[0], 401)
    check('khách hàng -> 403', upload(c1, PNG)[0], 403)

    print('--- Kiểm tra file ---')
    check('file chữ đổi tên thành .png -> 400', upload(s1, b'hello, not an image', 'fake.png', 'image/png')[0], 400)
    check('đầu PNG nhưng nội dung hỏng -> 400', upload(s1, b'\x89PNG\r\n\x1a\n' + os.urandom(200))[0], 400)
    check('file rỗng -> 400', upload(s1, b'')[0], 400)
    big = upload(s1, b'\x89PNG\r\n\x1a\n' + os.urandom(6 * 1024 * 1024))
    check('file 6 MB -> 413 kèm thông báo', (big[0], '5 MB' in ' '.join((big[1] or {}).get('details', []))), (413, True))
    check('sai tên field (image thay vì file) -> 400', upload(s1, PNG, field='image')[0], 400)
    check('gửi JSON vào API upload -> 415', call(s1, 'POST', '/uploads/images', {'file': 'x'})[0], 415)

    print('--- Upload hợp lệ ---')
    code, png = upload(s1, PNG, '../../evil.png', 'text/plain')     # name and type from the browser are ignored
    files.append(png['fileId'])
    check('PNG -> 201, nhận đúng loại và kích thước', (code, png['contentType'], png['width'], png['height']), (201, 'image/png', 64, 48))
    check('tên file ngẫu nhiên, không dùng tên gửi lên', ('evil' not in png['url'], png['url'].startswith('/unigear/uploads/images/')), (True, True))
    code, raw, headers = send(anon, urllib.request.Request(HOST + png['url']))
    check('mở URL ảnh -> 200, image/png, đúng nội dung', (code, headers.get('Content-Type'), raw == PNG), (200, 'image/png', True))
    code, jpg = upload(s1, JPG, 'photo.jpg', 'image/jpeg')
    files.append(jpg['fileId'])
    check('JPEG -> 201, image/jpeg', (code, jpg['contentType']), (201, 'image/jpeg'))
    mine = [f['fileId'] for f in call(s1, 'GET', '/uploads/images')[1]]
    check('seller thấy ảnh của mình', set(files) <= set(mine), True)
    theirs = [f['fileId'] for f in call(s2, 'GET', '/uploads/images')[1]]
    check('seller khác không thấy ảnh này', set(files) & set(theirs), set())
    check('seller khác xoá ảnh này -> 404', call(s2, 'DELETE', f"/uploads/images/{png['fileId']}")[0], 404)
    code, _, _ = send(anon, urllib.request.Request(HOST + '/unigear/uploads/images/..%2f..%2f.env'))
    check('đọc file ngoài thư mục bằng ../ -> không được (khác 200)', code != 200, True)

    print('--- Dùng ảnh trong sản phẩm (ownership) ---')
    cat = int(sql('select min(category_id) from categories'))
    body = lambda thumb, img: {'categoryId': cat, 'name': 'Upload test product', 'description': 'test', 'thumbnailUrl': thumb,
                               'options': [{'name': 'Màu', 'values': ['Cam']}],
                               'variants': [{'price': 100000, 'stock': 1, 'imageUrl': img, 'options': {'Màu': 'Cam'}}]}
    code, err = call(s2, 'POST', '/products', body(png['url'], None))
    check('seller khác dùng ảnh của seller1 -> 400', (code, 'yourself' in ' '.join((err or {}).get('details', []))), (400, True))
    code, product = call(s1, 'POST', '/products', body(png['url'], jpg['url']))
    check('seller1 dùng ảnh của mình làm thumbnail + ảnh biến thể -> 201',
          (code, product['thumbnailUrl'], product['variants'][0]['imageUrl']), (201, png['url'], jpg['url']))
    check('xoá ảnh đang làm thumbnail -> 409', call(s1, 'DELETE', f"/uploads/images/{png['fileId']}")[0], 409)
    check('xoá ảnh đang dùng cho biến thể -> 409', call(s1, 'DELETE', f"/uploads/images/{jpg['fileId']}")[0], 409)
    code, spare = upload(s1, PNG)
    check('xoá ảnh không ai dùng -> 204', call(s1, 'DELETE', f"/uploads/images/{spare['fileId']}")[0], 204)
    check('sau khi xoá, URL ảnh -> 404', send(anon, urllib.request.Request(HOST + spare['url']))[0], 404)
    check('file trên đĩa cũng bị xoá', os.path.exists(os.path.join(UPLOAD_DIR, spare['url'].rsplit('/', 1)[1])), False)
finally:
    if product:
        call(s1, 'DELETE', f"/products/{product['productId']}")
    for fid in files:
        name = sql(f'select file_name from uploaded_files where file_id = {fid}')
        sql(f'delete from uploaded_files where file_id = {fid}')
        if name and os.path.exists(os.path.join(UPLOAD_DIR, name)):
            os.remove(os.path.join(UPLOAD_DIR, name))
    print(f'\n{ok} PASS, {fail} FAIL')
