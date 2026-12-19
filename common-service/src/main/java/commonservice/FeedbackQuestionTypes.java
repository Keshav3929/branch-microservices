package commonservice;

import java.util.List;

public final class FeedbackQuestionTypes {

    private FeedbackQuestionTypes() {}

    public static final List<String> ALLOWED_TYPES = List.of(
            "TEXT_FIELD",
            "TEXT_AREA",
            "SINGLE_SELECT",
            "MULTI_SELECT",
            "EMOJI_RATING",
            "STAR_RATING",
            "YES_NO"
    );
}