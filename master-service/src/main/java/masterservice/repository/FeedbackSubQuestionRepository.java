package masterservice.repository;

import masterservice.entity.FeedbackSubQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FeedbackSubQuestionRepository extends JpaRepository<FeedbackSubQuestion, Long> {

    List<FeedbackSubQuestion> findByQuestion_Id(Long questionId);

    @Query("""
        SELECT DISTINCT s
        FROM FeedbackSubQuestion s
        LEFT JOIN FETCH s.subSubQuestions
        WHERE s.id = :id
        """)
    Optional<FeedbackSubQuestion> findWithSubSubQuestions(@Param("id") Long id);

    @Query("""
        SELECT DISTINCT s
        FROM FeedbackSubQuestion s
        LEFT JOIN FETCH s.subSubQuestions
        WHERE s.question.questionnaire.id = :id
        """)
    List<FeedbackSubQuestion> findWithSubSubQuestionsByQuestionnaireId(@Param("id") Long id);

    long countByQuestion_Id(Long questionId);
}