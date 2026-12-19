package masterservice.service;

import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackQuestionnaireSnapshotDto;
import masterservice.dto.FeedbackResponseRequestDto;
import masterservice.dto.FeedbackResponseResponseDto;
import masterservice.entity.FeedbackQuestionnaire;
import masterservice.entity.FeedbackQrCode;
import masterservice.exception.FeedbackException;
import masterservice.repository.FeedbackQuestionnaireRepository;
import masterservice.repository.FeedbackQrCodeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class FeedbackPublicService {

    private final FeedbackQrCodeRepository qrCodeRepository;
    private final FeedbackQuestionnaireRepository questionnaireRepository;
    private final FeedbackResponseService responseService;

    @Transactional(readOnly = true)
    public FeedbackQuestionnaireSnapshotDto getQuestionnaireByQrCode(String qrCode) {
        FeedbackQrCode qr = qrCodeRepository.findByQrCode(qrCode)
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QR_CODE_NOT_FOUND));

        if (!qr.isStatus()) {
            throw new FeedbackException(FeedbackException.Type.INVALID_REQUEST);
        }
        return getQuestionnaireById(qr.getQuestionnaireId());
    }

    private FeedbackQuestionnaireSnapshotDto getQuestionnaireById(Long id) {
        FeedbackQuestionnaire questionnaire = questionnaireRepository.findById(id)
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_NOT_FOUND));

        return responseService.buildSnapshot(questionnaire);
    }

    public FeedbackResponseResponseDto submitResponse(FeedbackResponseRequestDto dto) {
        return responseService.save(dto);
    }
}