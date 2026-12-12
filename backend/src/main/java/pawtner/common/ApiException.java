package pawtner.common;

import java.util.Map;
import org.springframework.http.HttpStatus;

public class ApiException extends RuntimeException {
    private final HttpStatus status;
    private final ErrorResponse response;

    public ApiException(HttpStatus status, String code, String message) {
        this(status, code, message, Map.of());
    }

    public ApiException(HttpStatus status, String code, String message, Map<String, String> fieldErrors) {
        super(message);
        this.status = status;
        this.response = new ErrorResponse(code, message, fieldErrors);
    }

    public HttpStatus status() {
        return status;
    }

    public ErrorResponse response() {
        return response;
    }
}
