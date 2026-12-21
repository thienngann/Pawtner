package pawtner.auth;

import jakarta.mail.internet.AddressException;
import jakarta.mail.internet.InternetAddress;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;
import pawtner.common.ApiException;

@Component
class RecoveryMail {
    private static final Logger LOG = LoggerFactory.getLogger(RecoveryMail.class);
    private final ObjectProvider<JavaMailSender> senders;
    private final String senderAddress;
    private final String from;
    private final String host;

    RecoveryMail(ObjectProvider<JavaMailSender> senders, @Value("${pawtner.auth.mail-from}") String from,
            @Value("${spring.mail.host}") String host, @Value("${spring.mail.username:}") String username) {
        this.senders = senders;
        this.from = from;
        this.host = host;
        this.senderAddress = senderAddress(from.isBlank() ? username : from);
    }

    void requireConfigured() {
        if (host.isBlank() || "smtp.example.com".equalsIgnoreCase(host.strip()) || senders.getIfAvailable() == null) {
            LOG.warn("OTP email unavailable: SMTP host is missing or unconfigured");
            throw unconfigured();
        }
        if (senderAddress == null) {
            LOG.warn("OTP email unavailable: sender address is missing or invalid ({})",
                    from.isBlank() ? "SMTP_USERNAME" : "SMTP_FROM");
            throw unconfigured();
        }
    }

    void send(String email, String code) {
        sendCode(email, code, "Mã khôi phục mật khẩu Pawtner");
    }

    void sendEmailVerification(String email, String code) {
        sendCode(email, code, "Mã xác minh email Pawtner");
    }

    private void sendCode(String email, String code, String subject) {
        var message = new SimpleMailMessage();
        message.setFrom(senderAddress);
        message.setTo(email);
        message.setSubject(subject);
        message.setText("Mã OTP của bạn là " + code + ". Mã có hiệu lực trong 5 phút.");
        try {
            senders.getObject().send(message);
        } catch (MailAuthenticationException exception) {
            LOG.warn("OTP email unavailable: SMTP authentication rejected; check configured credentials");
            throw unavailable();
        } catch (MailException exception) {
            LOG.warn("OTP email unavailable: SMTP delivery failed ({})",
                    exception.getMostSpecificCause().getClass().getSimpleName());
            throw unavailable();
        }
    }

    private static String senderAddress(String value) {
        String address = value.strip();
        // Spring's properties loader preserves quotes copied from dotenv examples.
        if (address.length() >= 2 && address.startsWith("\"") && address.endsWith("\"")) {
            address = address.substring(1, address.length() - 1).strip();
        }
        try {
            InternetAddress[] parsed = InternetAddress.parse(address, true);
            if (parsed.length != 1 || parsed[0].isGroup()) return null;
            parsed[0].validate();
            return parsed[0].toUnicodeString();
        } catch (AddressException exception) {
            return null;
        }
    }

    private ApiException unconfigured() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "RECOVERY_NOT_CONFIGURED",
                "Hệ thống chưa cấu hình email gửi mã OTP.");
    }

    private ApiException unavailable() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "RECOVERY_UNAVAILABLE",
                "Tạm thời không thể gửi mã OTP. Vui lòng thử lại sau.");
    }
}
