package com.study.fullstack.interview.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.common.audit.AdminAuditRecorder;
import com.study.fullstack.common.exception.ResourceNotFoundException;
import com.study.fullstack.common.security.AdminRoleGuard.AdminActor;
import com.study.fullstack.interview.entity.CompanyHiringProfileEntity;
import com.study.fullstack.interview.repository.CompanyHiringProfileJpaRepository;
import jakarta.validation.constraints.NotBlank;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class AdminHiringProfileService {

    private static final Set<String> ALLOWED_DECISIONS = Set.of("APPROVED", "REJECTED");
    private static final Set<String> PRIVATE_ONLY_BANKS = Set.of("bank-private-fintech");

    private final CompanyHiringProfileJpaRepository hiringProfileRepository;
    private final CareerFitAssessmentEngine assessmentEngine;
    private final ObjectMapper objectMapper;
    private final AdminAuditRecorder auditRecorder;

    public AdminHiringProfileService(
            CompanyHiringProfileJpaRepository hiringProfileRepository,
            CareerFitAssessmentEngine assessmentEngine,
            ObjectMapper objectMapper,
            @Autowired(required = false) AdminAuditRecorder auditRecorder
    ) {
        this.hiringProfileRepository = hiringProfileRepository;
        this.assessmentEngine = assessmentEngine;
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
        this.auditRecorder = auditRecorder;
    }

    public record RubricWeightsDto(
            int fundamentals,
            int systemDesign,
            int coding,
            int problemSolving,
            int communication
    ) {
    }

    public record AdminHiringProfileDto(
            String id,
            String companyId,
            String companyName,
            String companyDomain,
            String positionTitle,
            String archetype,
            String targetLevel,
            int minPassScore,
            RubricWeightsDto weights,
            List<String> mustHaveSkills,
            List<String> niceToHaveSkills,
            String approvalStatus,
            boolean isPublic,
            String submittedByEmail,
            String submittedAt,
            String reviewedReason
    ) {
    }

    public record ReviewHiringProfileRequest(
            @NotBlank(message = "Quyết định duyệt không được để trống.") String status,
            @NotBlank(message = "Nhận xét kiểm duyệt không được để trống.") String reason
    ) {
    }

    @Transactional
    public List<AdminHiringProfileDto> listAllProfiles() {
        assessmentEngine.ensureDefaultHiringProfiles();
        return hiringProfileRepository.findAllByOrderByUpdatedAtDesc().stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public AdminHiringProfileDto reviewProfile(String profileId, ReviewHiringProfileRequest req, AdminActor actor) {
        assessmentEngine.ensureDefaultHiringProfiles();
        String decision = req.status().trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_DECISIONS.contains(decision)) {
            throw new IllegalArgumentException("Quyết định kiểm duyệt chỉ chấp nhận APPROVED hoặc REJECTED.");
        }
        String reason = req.reason().trim();
        if (reason.length() < 5) {
            throw new IllegalArgumentException("Vui lòng nhập nhận xét kiểm duyệt (tối thiểu 5 ký tự).");
        }

        CompanyHiringProfileEntity entity = hiringProfileRepository.findById(profileId)
                .orElseThrow(() -> new ResourceNotFoundException("CompanyHiringProfile", profileId));

        String previousStatus = entity.getApprovalStatus();
        boolean previousPublic = entity.isPublic();

        entity.setApprovalStatus(decision);
        entity.setReviewedReason(reason);
        boolean isPrivateBank = entity.getLinkedChallengeBankId() != null
                && PRIVATE_ONLY_BANKS.contains(entity.getLinkedChallengeBankId().toLowerCase(Locale.ROOT));
        entity.setPublic("APPROVED".equals(decision) && !isPrivateBank);
        entity.setUpdatedAt(Instant.now());
        entity = hiringProfileRepository.save(entity);

        if (auditRecorder != null) {
            auditRecorder.record(
                    actor.actorId(),
                    actor.email(),
                    actor.fullName(),
                    "APPROVED".equals(decision) ? "HIRING_PROFILE_APPROVED" : "HIRING_PROFILE_REJECTED",
                    "HIRING_PROFILE",
                    entity.getCompanyName() + " / " + entity.getPositionTitle(),
                    reason,
                    Map.of("approvalStatus", previousStatus, "isPublic", previousPublic),
                    Map.of("approvalStatus", decision, "isPublic", entity.isPublic()),
                    actor.ipAddress()
            );
        }

        return toDto(entity);
    }

    private AdminHiringProfileDto toDto(CompanyHiringProfileEntity entity) {
        Map<String, Integer> rawWeights = readWeights(entity.getRubricWeightsJson());
        RubricWeightsDto weights = new RubricWeightsDto(
                rawWeights.getOrDefault("theory", rawWeights.getOrDefault("fundamentals", 25)),
                rawWeights.getOrDefault("systemDesign", 10),
                rawWeights.getOrDefault("coding", 35),
                rawWeights.getOrDefault("problemSolving", 20),
                rawWeights.getOrDefault("communication", 10)
        );
        List<String> mustHave = splitCsv(
                entity.getMustHaveSkillsCsv() != null && !entity.getMustHaveSkillsCsv().isBlank()
                        ? entity.getMustHaveSkillsCsv()
                        : entity.getTechStackCsv()
        );
        List<String> niceToHave = splitCsv(entity.getNiceToHaveSkillsCsv());
        String domain = entity.getCompanyDomain() != null ? entity.getCompanyDomain() : "";
        String submittedBy = entity.getSubmittedByEmail() != null && !entity.getSubmittedByEmail().isBlank()
                ? entity.getSubmittedByEmail()
                : "hr@" + (domain.isBlank() ? "company.local" : domain);
        String companyId = entity.getId().replaceFirst("^hp-", "comp-");

        return new AdminHiringProfileDto(
                entity.getId(),
                companyId,
                entity.getCompanyName(),
                domain,
                entity.getPositionTitle(),
                entity.getArchetype(),
                entity.getTargetLevel(),
                entity.getMinPassScore(),
                weights,
                mustHave,
                niceToHave,
                entity.getApprovalStatus(),
                entity.isPublic(),
                submittedBy,
                entity.getUpdatedAt() != null ? entity.getUpdatedAt().toString() : Instant.now().toString(),
                entity.getReviewedReason()
        );
    }

    private Map<String, Integer> readWeights(String json) {
        if (json == null || json.isBlank()) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ex) {
            return Map.of();
        }
    }

    private List<String> splitCsv(String csv) {
        if (csv == null || csv.isBlank()) {
            return List.of();
        }
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }
}
