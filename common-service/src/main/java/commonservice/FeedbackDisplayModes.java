package commonservice;

import java.util.List;

public final class FeedbackDisplayModes {

    private FeedbackDisplayModes() {}

    public static final List<String> ALLOWED_MODES = List.of(
            "STEP_BY_STEP",
            "ALL_QUESTIONS",
            "SECTION_WISE"
    );
}