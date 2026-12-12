package pawtner.shop;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalTime;
import org.springframework.http.HttpStatus;
import pawtner.common.ApiException;

final class ShopReviewData {
    private ShopReviewData() {}

    record Details(@NotBlank @Size(max = 150) String name,
            @NotBlank @Size(max = 80) String category,
            @NotBlank @Pattern(regexp = "[+0-9(). -]{7,25}") String phone,
            @NotBlank @Size(max = 350) String address,
            @Size(max = 3000) String description,
            @Email @Size(max = 254) String email,
            @NotNull Double lat, @NotNull Double lng,
            @NotNull LocalTime opensAt, @NotNull LocalTime closesAt) {
        Details {
            name = trim(name);
            category = trim(category);
            phone = trim(phone);
            address = trim(address);
            description = trim(description);
            email = trim(email);
        }

        void check() {
            if (!VietmapController.validCoordinates(lat, lng) || !opensAt.isBefore(closesAt)) {
                throw error(HttpStatus.BAD_REQUEST, "INVALID_SHOP_DETAILS", "Vị trí hoặc giờ mở cửa không hợp lệ.");
            }
        }
    }

    enum Status { PENDING, APPROVED, REJECTED }

    record Decision(@NotNull Status status, @Size(max = 800) String note) {
        Decision { note = trim(note); }

        void check() {
            if (status == Status.PENDING || (status == Status.REJECTED && (note == null || note.isBlank()))) {
                throw error(HttpStatus.BAD_REQUEST, "INVALID_DECISION", "Chọn quyết định hợp lệ và nhập lý do nếu từ chối.");
            }
        }
    }

    static ApiException error(HttpStatus status, String code, String message) {
        return new ApiException(status, code, message);
    }

    static ApiException forbidden() {
        return error(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này.");
    }

    static ApiException missing() {
        return error(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy hồ sơ hoặc cửa hàng.");
    }

    static ApiException conflict() {
        return error(HttpStatus.CONFLICT, "SHOP_REVIEW_CONFLICT", "Trạng thái hồ sơ đã thay đổi. Vui lòng tải lại.");
    }

    private static String trim(String value) {
        return value == null ? null : value.strip();
    }
}
