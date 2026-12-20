package masterservice.repository;

import masterservice.entity.FeedbackQuestion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FeedbackQuestionRepository extends JpaRepository<FeedbackQuestion, Long> {

    List<FeedbackQuestion> findByQuestionnaire_IdOrderByDisplayOrder(Long questionnaireId);

    List<FeedbackQuestion> findByQuestionnaire_IdAndActiveTrueOrderByDisplayOrder(Long questionnaireId);
}
