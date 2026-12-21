package pawtner.common;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Locale;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;

public final class ImageValidation {
    private ImageValidation() {}

    public static boolean matches(byte[] bytes, String type) {
        if (!"image/png".equals(type) && !"image/jpeg".equals(type)) return false;
        try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) return false;
            var reader = readers.next();
            try {
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!type.equals("image/" + format)) return false;
                reader.setInput(stream, true, true);
                return reader.getWidth(0) > 0 && reader.getHeight(0) > 0;
            } finally {
                reader.dispose();
            }
        } catch (IOException | IllegalArgumentException exception) {
            return false;
        }
    }
}
