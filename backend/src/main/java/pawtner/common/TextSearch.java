package pawtner.common;

import java.text.Normalizer;
import java.util.Locale;

/** Shared Vietnamese diacritic-folding helpers for SQL and in-memory search. */
public final class TextSearch {
    public static final String VI_ACCENTS =
            "áàảãạăắằẳẵặâấầẩẫậéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵđ";
    public static final String VI_PLAIN =
            "aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd";

    private TextSearch() {}

    public static String normalize(String value) {
        if (value == null) return "";
        String lower = value.trim().toLowerCase(Locale.ROOT).replace('đ', 'd');
        return Normalizer.normalize(lower, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
    }

    public static String sqlNormalized(String sqlExpression) {
        return "translate(lower(" + sqlExpression + "), '" + VI_ACCENTS + "', '" + VI_PLAIN + "')";
    }
}
