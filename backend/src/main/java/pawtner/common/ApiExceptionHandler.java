package pawtner.common;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {
    private static final String INVALID_DATA = "Dữ liệu không hợp lệ.";

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ErrorResponse> handleApiException(ApiException exception) {
        return ResponseEntity.status(exception.status()).contentType(MediaType.APPLICATION_JSON).body(exception.response());
    }

    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception exception, Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        if (status.isSameCodeAs(HttpStatus.BAD_REQUEST)) {
            Map<String, String> fieldErrors = new LinkedHashMap<>();
            if (exception instanceof MethodArgumentNotValidException validation) {
                validation.getBindingResult().getFieldErrors().forEach(error -> fieldErrors.putIfAbsent(
                        error.getField(), Objects.requireNonNullElse(error.getDefaultMessage(), INVALID_DATA)));
            }
            if (exception instanceof HandlerMethodValidationException validation) {
                validation.getParameterValidationResults().forEach(result -> {
                    if (result instanceof org.springframework.validation.method.ParameterErrors errors) {
                        errors.getFieldErrors().forEach(error -> fieldErrors.putIfAbsent(
                                error.getField(), Objects.requireNonNullElse(error.getDefaultMessage(), INVALID_DATA)));
                    } else {
                        String name = Objects.requireNonNullElse(result.getMethodParameter().getParameterName(),
                                "arg" + result.getMethodParameter().getParameterIndex());
                        result.getResolvableErrors().forEach(error -> fieldErrors.putIfAbsent(
                                name, Objects.requireNonNullElse(error.getDefaultMessage(), INVALID_DATA)));
                    }
                });
            }
            String code = exception instanceof MethodArgumentNotValidException
                    || exception instanceof HandlerMethodValidationException ? "VALIDATION_ERROR" : "BAD_REQUEST";
            body = new ErrorResponse(code, INVALID_DATA, fieldErrors);
        } else {
            body = switch (status.value()) {
                case 401 -> new ErrorResponse("UNAUTHORIZED", "Vui lòng đăng nhập.", Map.of());
                case 403 -> new ErrorResponse("FORBIDDEN", "Bạn không có quyền thực hiện thao tác này.", Map.of());
                case 404 -> new ErrorResponse("NOT_FOUND", "Không tìm thấy tài nguyên.", Map.of());
                case 409 -> new ErrorResponse("CONFLICT", "Dữ liệu bị xung đột.", Map.of());
                default -> body;
            };
        }
        return super.handleExceptionInternal(exception, body, headers, status, request);
    }
}
