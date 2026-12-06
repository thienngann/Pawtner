package pawtner.shared.http;

import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import java.io.IOException;
import java.io.InputStream;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class HttpSupport {
    private HttpSupport() {}

    public static void applyCors(Headers headers) {
        headers.set("Access-Control-Allow-Origin", "*");
        headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
        headers.set("Access-Control-Allow-Headers", "Content-Type, X-User-Email, X-User-Role-Admin, X-File-Name");
    }

    public static String firstHeader(Headers headers, String name) {
        List<String> values = headers.get(name);
        return (values == null || values.isEmpty()) ? "" : values.get(0);
    }

    public static String readBodyString(InputStream is) throws IOException {
        return new String(is.readAllBytes(), StandardCharsets.UTF_8);
    }

    public static Map<String, String> parseQuery(String rawQuery) {
        Map<String, String> map = new HashMap<>();
        if (rawQuery == null || rawQuery.isBlank()) return map;
        for (String pair : rawQuery.split("&")) {
            int idx = pair.indexOf('=');
            if (idx > 0) {
                String k = URLDecoder.decode(pair.substring(0, idx), StandardCharsets.UTF_8);
                String v = URLDecoder.decode(pair.substring(idx + 1), StandardCharsets.UTF_8);
                map.put(k, v);
            }
        }
        return map;
    }

    public static int parseInt(String val, int fallback) {
        if (val == null || val.isBlank()) return fallback;
        try {
            return Integer.parseInt(val.trim());
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }

    public static void sendJson(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(status, bytes.length);
        exchange.getResponseBody().write(bytes);
    }

    public static void sendMethodNotAllowed(HttpExchange exchange, String allow) throws IOException {
        exchange.getResponseHeaders().set("Allow", allow);
        sendJson(exchange, 405, "{\"error\":\"Phương thức HTTP không được hỗ trợ.\"}");
    }

    public static String jsonStr(String value) {
        if (value == null) return "null";
        StringBuilder sb = new StringBuilder("\"");
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\b' -> sb.append("\\b");
                case '\f' -> sb.append("\\f");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
                }
            }
        }
        sb.append("\"");
        return sb.toString();
    }

    public static String jsonList(List<String> items) {
        if (items == null || items.isEmpty()) return "[]";
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < items.size(); i++) {
            if (i > 0) sb.append(",");
            sb.append(jsonStr(items.get(i)));
        }
        sb.append("]");
        return sb.toString();
    }

    public static String toJsonMap(Map<String, Object> map) {
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (Map.Entry<String, Object> entry : map.entrySet()) {
            if (!first) sb.append(",");
            first = false;
            sb.append(jsonStr(entry.getKey())).append(":");
            Object v = entry.getValue();
            if (v instanceof Boolean || v instanceof Number) {
                sb.append(v);
            } else if (v == null) {
                sb.append("null");
            } else {
                sb.append(jsonStr(String.valueOf(v)));
            }
        }
        sb.append("}");
        return sb.toString();
    }

    public static Map<String, Object> parseJsonObject(String raw) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (raw == null) return result;
        String s = raw.trim();
        if (!s.startsWith("{") || !s.endsWith("}")) return result;
        String inner = s.substring(1, s.length() - 1).trim();
        if (inner.isEmpty()) return result;

        int i = 0;
        int n = inner.length();
        while (i < n) {
            while (i < n && Character.isWhitespace(inner.charAt(i))) i++;
            if (i >= n) break;
            if (inner.charAt(i) != '"') break;
            StringResult key = readJsonString(inner, i);
            i += key.encodedLength;
            while (i < n && inner.charAt(i) != ':') i++;
            if (i < n && inner.charAt(i) == ':') i++;
            while (i < n && Character.isWhitespace(inner.charAt(i))) i++;
            if (i >= n) break;

            char ch = inner.charAt(i);
            if (ch == '"') {
                StringResult strRes = readJsonString(inner, i);
                result.put(key.value, strRes.value);
                i += strRes.encodedLength;
            } else if (ch == '[') {
                int endArr = inner.indexOf(']', i + 1);
                if (endArr > i) {
                    String arrContent = inner.substring(i + 1, endArr).trim();
                    List<String> list = new ArrayList<>();
                    if (!arrContent.isEmpty()) {
                        int k = 0;
                        while (k < arrContent.length()) {
                            while (k < arrContent.length() && arrContent.charAt(k) != '"') k++;
                            if (k < arrContent.length() && arrContent.charAt(k) == '"') {
                                StringResult itemRes = readJsonString(arrContent, k);
                                list.add(itemRes.value);
                                k += itemRes.encodedLength;
                            } else {
                                break;
                            }
                        }
                    }
                    result.put(key.value, list);
                    i = endArr + 1;
                } else {
                    break;
                }
            } else {
                int comma = inner.indexOf(',', i);
                String token = (comma == -1 ? inner.substring(i) : inner.substring(i, comma)).trim();
                if ("true".equals(token)) result.put(key.value, Boolean.TRUE);
                else if ("false".equals(token)) result.put(key.value, Boolean.FALSE);
                else if ("null".equals(token)) result.put(key.value, null);
                else result.put(key.value, token);
                i = comma == -1 ? n : comma + 1;
            }

            while (i < n && (Character.isWhitespace(inner.charAt(i)) || inner.charAt(i) == ',')) i++;
        }
        return result;
    }

    private record StringResult(String value, int encodedLength) {}

    private static StringResult readJsonString(String src, int startQuote) {
        StringBuilder sb = new StringBuilder();
        int i = startQuote + 1;
        int n = src.length();
        while (i < n) {
            char c = src.charAt(i++);
            if (c == '"') {
                return new StringResult(sb.toString(), i - startQuote);
            }
            if (c == '\\' && i < n) {
                char esc = src.charAt(i++);
                switch (esc) {
                    case '"' -> sb.append('"');
                    case '\\' -> sb.append('\\');
                    case '/' -> sb.append('/');
                    case 'b' -> sb.append('\b');
                    case 'f' -> sb.append('\f');
                    case 'n' -> sb.append('\n');
                    case 'r' -> sb.append('\r');
                    case 't' -> sb.append('\t');
                    case 'u' -> {
                        if (i + 4 <= n) {
                            sb.append((char) Integer.parseInt(src.substring(i, i + 4), 16));
                            i += 4;
                        }
                    }
                    default -> sb.append(esc);
                }
            } else {
                sb.append(c);
            }
        }
        return new StringResult(sb.toString(), n - startQuote);
    }
}