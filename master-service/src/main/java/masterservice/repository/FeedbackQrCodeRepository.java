package masterservice.repository;

import masterservice.entity.FeedbackQrCode;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FeedbackQrCodeRepository extends JpaRepository<FeedbackQrCode, Long> {

    Optional<FeedbackQrCode> findByQrCode(String qrCode);

    List<FeedbackQrCode> findByQuestionnaireId(Long questionnaireId);
}
