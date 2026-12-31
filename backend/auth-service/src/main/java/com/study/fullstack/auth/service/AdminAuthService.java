package com.study.fullstack.auth.service;

import com.study.fullstack.auth.entity.CompanyEntity;
import com.study.fullstack.auth.entity.LearnerPreferenceEntity;
import com.study.fullstack.auth.entity.OAuth2AccountEntity;
import com.study.fullstack.auth.entity.UserEntity;
import com.study.fullstack.auth.exception.AuthProblemException;
import com.study.fullstack.auth.model.AdminAuthDtos.*;
import com.study.fullstack.auth.repository.CompanyJpaRepository;
import com.study.fullstack.auth.repository.LearnerPreferenceJpaRepository;
import com.study.fullstack.auth.repository.OAuth2AccountJpaRepository;
import com.study.fullstack.auth.repository.RefreshTokenJpaRepository;
import com.study.fullstack.auth.repository.UserJpaRepository;
import com.study.fullstack.common.exception.ResourceNotFoundException;
import com.study.fullstack.common.security.AdminRoleGuard.AdminActor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class AdminAuthService {

    private static final Set<String> ALLOWED_ROLES = Set.of("ROLE_LEARNER", "ROLE_RECRUITER", "ROLE_ADMIN");
    private static final Set<String> ALLOWED_STATUSES = Set.of("ACTIVE", "LOCKED", "DISABLED");
    private static final Set<String> ALLOWED_VERIFY_DECISIONS = Set.of("VERIFIED", "REJECTED");

    private final UserJpaRepository userRepository;
    private final CompanyJpaRepository companyRepository;
    private final LearnerPreferenceJpaRepository preferenceRepository;
    private final OAuth2AccountJpaRepository oauth2AccountRepository;
    private final RefreshTokenJpaRepository refreshTokenRepository;
    private final AdminAuditService auditService;

    public AdminAuthService(
            UserJpaRepository userRepository,
            CompanyJpaRepository companyRepository,
            LearnerPreferenceJpaRepository preferenceRepository,
            OAuth2AccountJpaRepository oauth2AccountRepository,
            RefreshTokenJpaRepository refreshTokenRepository,
            AdminAuditService auditService
    ) {
        this.userRepository = userRepository;
        this.companyRepository = companyRepository;
        this.preferenceRepository = preferenceRepository;
        this.oauth2AccountRepository = oauth2AccountRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<AdminUserDto> listUsers() {
        Instant now = Instant.now();
        List<UserEntity> users = userRepository.findAllByOrderByCreatedAtDesc();
        Map<UUID, LearnerPreferenceEntity> prefsByUserId = new HashMap<>();
        for (LearnerPreferenceEntity pref : preferenceRepository.findAll()) {
            prefsByUserId.put(pref.getUserId(), pref);
        }
        return users.stream().map(u -> toAdminUserDto(u, prefsByUserId.get(u.getId()), now)).toList();
    }

    @Transactional
    public AdminUserDto changeUserRole(UUID userId, ChangeUserRoleRequest req, AdminActor actor) {
        String reason = validateReason(req.reason());
        String nextRole = req.role().trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_ROLES.contains(nextRole)) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "invalid-role",
                    "Vai trò không hợp lệ",
                    "Vai trò chỉ chấp nhận ROLE_LEARNER, ROLE_RECRUITER hoặc ROLE_ADMIN."
            );
        }

        UserEntity target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId.toString()));

        String previousRole = target.getRole();
        if (isSelfAction(target, actor) && !"ROLE_ADMIN".equalsIgnoreCase(nextRole)) {
            throw new AuthProblemException(
                    HttpStatus.FORBIDDEN,
                    "admin-self-demotion-forbidden",
                    "Không thể tự hạ quyền",
                    "Chính sách bảo mật: Quản trị viên không thể tự hạ quyền của chính mình."
            );
        }

        if ("ROLE_ADMIN".equalsIgnoreCase(previousRole)
                && "ACTIVE".equalsIgnoreCase(target.getAccountStatus())
                && !"ROLE_ADMIN".equalsIgnoreCase(nextRole)) {
            long activeAdmins = userRepository.countByRoleIgnoreCaseAndAccountStatusIgnoreCase("ROLE_ADMIN", "ACTIVE");
            if (activeAdmins <= 1) {
                throw new AuthProblemException(
                        HttpStatus.BAD_REQUEST,
                        "last-active-admin-protected",
                        "Bảo vệ Quản trị viên cuối cùng",
                        "Không thể gỡ quyền Quản trị viên của tài khoản hoạt động cuối cùng trong hệ thống."
                );
            }
        }

        target.setRole(nextRole);
        target = userRepository.save(target);

        auditService.record(
                actor.actorId(),
                actor.email(),
                actor.fullName(),
                "USER_ROLE_CHANGED",
                "USER",
                target.getEmail(),
                reason,
                Map.of("role", previousRole),
                Map.of("role", nextRole),
                actor.ipAddress()
        );

        LearnerPreferenceEntity pref = preferenceRepository.findById(target.getId()).orElse(null);
        return toAdminUserDto(target, pref, Instant.now());
    }

    @Transactional
    public AdminUserDto changeUserStatus(UUID userId, ChangeUserStatusRequest req, AdminActor actor) {
        String reason = validateReason(req.reason());
        String nextStatus = req.status().trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_STATUSES.contains(nextStatus)) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "invalid-account-status",
                    "Trạng thái tài khoản không hợp lệ",
                    "Trạng thái chỉ chấp nhận ACTIVE, LOCKED hoặc DISABLED."
            );
        }

        UserEntity target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId.toString()));

        String previousStatus = target.getAccountStatus();
        if (isSelfAction(target, actor) && !"ACTIVE".equals(nextStatus)) {
            throw new AuthProblemException(
                    HttpStatus.FORBIDDEN,
                    "admin-self-lock-forbidden",
                    "Không thể tự khóa tài khoản",
                    "Chính sách bảo mật: Quản trị viên không thể tự khóa hoặc vô hiệu hóa chính mình."
            );
        }

        if ("ROLE_ADMIN".equalsIgnoreCase(target.getRole())
                && "ACTIVE".equalsIgnoreCase(previousStatus)
                && !"ACTIVE".equals(nextStatus)) {
            long activeAdmins = userRepository.countByRoleIgnoreCaseAndAccountStatusIgnoreCase("ROLE_ADMIN", "ACTIVE");
            if (activeAdmins <= 1) {
                throw new AuthProblemException(
                        HttpStatus.BAD_REQUEST,
                        "last-active-admin-protected",
                        "Bảo vệ Quản trị viên cuối cùng",
                        "Không thể khóa hoặc vô hiệu hóa tài khoản Quản trị viên hoạt động cuối cùng."
                );
            }
        }

        target.setAccountStatus(nextStatus);
        if ("ACTIVE".equals(nextStatus)) {
            target.setFailedLoginAttempts(0);
            target.setLockedUntil(null);
        } else {
            refreshTokenRepository.revokeAllForUser(target.getId());
        }
        target = userRepository.save(target);

        auditService.record(
                actor.actorId(),
                actor.email(),
                actor.fullName(),
                "ACTIVE".equals(nextStatus) ? "USER_UNLOCKED" : "USER_STATUS_RESTRICTED",
                "USER",
                target.getEmail(),
                reason,
                Map.of("status", previousStatus),
                Map.of("status", nextStatus),
                actor.ipAddress()
        );

        LearnerPreferenceEntity pref = preferenceRepository.findById(target.getId()).orElse(null);
        return toAdminUserDto(target, pref, Instant.now());
    }

    @Transactional
    public ForceLogoutResponse forceLogoutAll(UUID userId, ForceLogoutRequest req, AdminActor actor) {
        String reason = validateReason(req.reason());
        UserEntity target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId.toString()));

        int activeBefore = (int) refreshTokenRepository.countByUser_IdAndRevokedFalseAndExpiresAtAfter(userId, Instant.now());
        int revoked = refreshTokenRepository.revokeAllForUser(userId);

        auditService.record(
                actor.actorId(),
                actor.email(),
                actor.fullName(),
                "USER_REFRESH_TOKENS_REVOKED",
                "USER",
                target.getEmail(),
                reason,
                Map.of("activeSessions", activeBefore),
                Map.of("activeSessions", 0, "revokedCount", revoked),
                actor.ipAddress()
        );

        return new ForceLogoutResponse(userId.toString(), Math.max(revoked, activeBefore), 0);
    }

    @Transactional(readOnly = true)
    public List<AdminCompanyDto> listCompanies() {
        return companyRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::toAdminCompanyDto)
                .toList();
    }

    @Transactional
    public AdminCompanyDto verifyCompany(UUID companyId, VerifyCompanyRequest req, AdminActor actor) {
        String reason = validateReason(req.reason());
        String nextStatus = req.status().trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_VERIFY_DECISIONS.contains(nextStatus)) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "invalid-verification-status",
                    "Quyết định xác minh không hợp lệ",
                    "Chỉ chấp nhận VERIFIED hoặc REJECTED."
            );
        }

        CompanyEntity company = companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Company", companyId.toString()));

        String previousStatus = company.getVerificationStatus();
        company.setVerificationStatus(nextStatus);
        company.setReviewedReason(reason);
        company.setVerifiedAt("VERIFIED".equals(nextStatus) ? Instant.now() : null);
        company = companyRepository.save(company);

        auditService.record(
                actor.actorId(),
                actor.email(),
                actor.fullName(),
                "VERIFIED".equals(nextStatus) ? "COMPANY_VERIFIED" : "COMPANY_REJECTED",
                "COMPANY",
                company.getName() + " (" + company.getDomain() + ")",
                reason,
                Map.of("verificationStatus", previousStatus),
                Map.of("verificationStatus", nextStatus),
                actor.ipAddress()
        );

        return toAdminCompanyDto(company);
    }

    private AdminUserDto toAdminUserDto(UserEntity user, LearnerPreferenceEntity pref, Instant now) {
        int activeSessions = (int) refreshTokenRepository
                .countByUser_IdAndRevokedFalseAndExpiresAtAfter(user.getId(), now);
        List<String> providers = new ArrayList<>();
        if (user.getPasswordHash() != null && !user.getPasswordHash().isBlank()) {
            providers.add("LOCAL");
        }
        for (OAuth2AccountEntity linked : oauth2AccountRepository.findByUser_Id(user.getId())) {
            String p = linked.getProvider() != null ? linked.getProvider().toUpperCase(Locale.ROOT) : "";
            if (!p.isEmpty() && !providers.contains(p)) {
                providers.add(p);
            }
        }
        if (providers.isEmpty()) {
            providers.add("LOCAL");
        }
        String targetRole = pref != null ? pref.getTargetRole() : null;
        String targetLevel = pref != null ? pref.getTargetLevel() : null;

        return new AdminUserDto(
                user.getId().toString(),
                user.getEmail(),
                user.getFullName(),
                user.getHeadline() != null ? user.getHeadline() : "",
                user.getRole(),
                user.getAccountStatus(),
                user.getCompanyName(),
                user.getFailedLoginAttempts(),
                activeSessions,
                providers,
                targetRole,
                targetLevel,
                user.getLastLoginAt() != null ? user.getLastLoginAt().toString() : null,
                user.getCreatedAt() != null ? user.getCreatedAt().toString() : now.toString()
        );
    }

    private AdminCompanyDto toAdminCompanyDto(CompanyEntity company) {
        UserEntity owner = company.getOwnerUser();
        return new AdminCompanyDto(
                company.getId().toString(),
                company.getName(),
                company.getDomain(),
                owner != null ? owner.getEmail() : "",
                owner != null ? owner.getFullName() : "",
                company.getVerificationStatus(),
                company.getCreatedAt() != null ? company.getCreatedAt().toString() : Instant.now().toString(),
                company.getReviewedReason()
        );
    }

    private static boolean isSelfAction(UserEntity target, AdminActor actor) {
        if (actor.actorId() != null && actor.actorId().equals(target.getId())) {
            return true;
        }
        return actor.email() != null && actor.email().equalsIgnoreCase(target.getEmail());
    }

    private static String validateReason(String rawReason) {
        String trimmed = rawReason != null ? rawReason.trim() : "";
        if (trimmed.length() < 5) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "audit-reason-required",
                    "Thiếu lý do thao tác",
                    "Vui lòng nhập lý do thao tác (tối thiểu 5 ký tự) để ghi Nhật ký Kiểm toán."
            );
        }
        return trimmed;
    }
}
