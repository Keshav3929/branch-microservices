package masterservice.repository;

import masterservice.entity.FeedbackQuestionnaire;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FeedbackQuestionnaireRepository extends JpaRepository<FeedbackQuestionnaire, Long> {

    boolean existsByQuestionnaireCode(String questionnaireCode);

    boolean existsByQuestionnaireCodeAndIdNot(String questionnaireCode, Long id);
}
