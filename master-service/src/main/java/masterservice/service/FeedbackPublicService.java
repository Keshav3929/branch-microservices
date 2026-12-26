package masterservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackQrCodeResponseDto;
import masterservice.dto.FeedbackQuestionnaireSnapshotDto;
import masterservice.dto.FeedbackResponseRequestDto;
import masterservice.dto.FeedbackResponseResponseDto;
import masterservice.entity.FeedbackQuestionnaire;
import masterservice.entity.FeedbackQrCode;
import masterservice.exception.FeedbackException;
import masterservice.repository.FeedbackQuestionnaireRepository;
import masterservice.repository.FeedbackQrCodeRepository;
import org.springframework.beans.BeanUtils;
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

        if (!qr.isStatus())
            throw new FeedbackException(FeedbackException.Type.INVALID_REQUEST);

        FeedbackQrCodeResponseDto qrCodeResponse = new FeedbackQrCodeResponseDto();
        BeanUtils.copyProperties(qr, qrCodeResponse);

        // The form needs the QR code id to submit the response
        FeedbackQuestionnaireSnapshotDto snapshot = getQuestionnaireById(qr.getQuestionnaireId());
        snapshot.setQrCode(qrCodeResponse);
        return snapshot;
    }

    private FeedbackQuestionnaireSnapshotDto getQuestionnaireById(Long id) {
        FeedbackQuestionnaire questionnaire = questionnaireRepository.findById(id)
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_NOT_FOUND));

        responseService.checkAvailable(questionnaire);
        return responseService.buildSnapshot(questionnaire);
    }

    public FeedbackResponseResponseDto submitResponse(FeedbackResponseRequestDto dto) throws JsonProcessingException {
        return responseService.save(dto);
    }
}