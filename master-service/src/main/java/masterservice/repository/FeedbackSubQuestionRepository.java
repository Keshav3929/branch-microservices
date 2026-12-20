package masterservice.repository;

import masterservice.entity.FeedbackSubQuestion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FeedbackSubQuestionRepository extends JpaRepository<FeedbackSubQuestion, Long> {

    List<FeedbackSubQuestion> findByQuestion_IdOrderByDisplayOrder(Long questionId);
}
