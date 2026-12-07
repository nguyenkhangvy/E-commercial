package com.unigear.backend.exception;

import com.unigear.backend.dto.response.ErrorDetailResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.ArrayList;
import java.util.List;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler(AppException.class)
    public ResponseEntity<ErrorDetailResponse> handleAppException(AppException e) {
        log.warn("AppException: {}", e.getMessage());
        return buildResponse(e.getStatus(), List.of(e.getMessage()));

    }
    // @Valid fails -> 400, lists every wrong field
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorDetailResponse> handleValidation(MethodArgumentNotValidException e) {
        List<String> details = new ArrayList<>();
        for (FieldError fe : e.getBindingResult().getFieldErrors()) {
            details.add(fe.getField() + ": " + fe.getDefaultMessage());
        }
        return buildResponse(HttpStatus.BAD_REQUEST, details);
    }

    // /api/products/abc (wrong type) or broken JSON body -> 400
    @ExceptionHandler({MethodArgumentTypeMismatchException.class, HttpMessageNotReadableException.class})
    public ResponseEntity<ErrorDetailResponse> handleBadRequest(Exception e) {
        log.warn("Bad request: {}", e.getMessage());
        return buildResponse(HttpStatus.BAD_REQUEST, List.of("Invalid request data"));
    }

    // Missing a required @RequestParam -> 400
    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ErrorDetailResponse> handleMissingParam(MissingServletRequestParameterException e) {
        return buildResponse(HttpStatus.BAD_REQUEST, List.of("Missing parameter: " + e.getParameterName()));
    }

    //Wrong URL -> 404
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorDetailResponse> handleNoResult(NoResourceFoundException e){
        return buildResponse(HttpStatus.NOT_FOUND, List.of("Resource not found"));
    }

    //Right URL, but Wrong Method
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorDetailResponse> handleMethodNotAllowed(HttpRequestMethodNotSupportedException e){
        return buildResponse(HttpStatus.METHOD_NOT_ALLOWED, List.of("Method " + e.getMethod() + " is not supported"));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorDetailResponse> handleException(Exception e) {
        log.error("Unexpected error", e);
        return buildResponse(HttpStatus.INTERNAL_SERVER_ERROR, List.of("Internal server error"));
    }

    private ResponseEntity<ErrorDetailResponse> buildResponse(HttpStatus status, List<String> details) {
        ErrorDetailResponse errorDetailResponse = new ErrorDetailResponse();
        errorDetailResponse.setError(status.getReasonPhrase());
        errorDetailResponse.setDetails(details);
        return ResponseEntity.status(status).body(errorDetailResponse);
    }
}
