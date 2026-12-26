package commonservice;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
public class FeedbackMapper {

    public static final TypeReference<List<String>> STRING_LIST = new TypeReference<>() {};
    public static final TypeReference<Map<String, String>> STRING_MAP = new TypeReference<>() {};
    public static final TypeReference<Map<String, List<String>>> OPTIONS_MAP = new TypeReference<>() {};
    public static final TypeReference<Map<String, Object>> OBJECT_MAP = new TypeReference<>() {};

    private final ObjectMapper objectMapper;

    public FeedbackMapper(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public String serialize(Object value) {
        try {
            return value == null ? null : objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to serialize feedback data", e);
        }
    }

    public <T> T deserialize(String json, TypeReference<T> type) {
        try {
            return json == null ? null : objectMapper.readValue(json, type);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to deserialize feedback data", e);
        }
    }
}