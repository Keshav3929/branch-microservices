package masterservice.repository;

import masterservice.entity.FeedbackSubSubQuestion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FeedbackSubSubQuestionRepository extends JpaRepository<FeedbackSubSubQuestion, Long> {

    List<FeedbackSubSubQuestion> findBySubQuestion_Id(Long subQuestionId);

    long countBySubQuestion_Id(Long subQuestionId);
}
