package com.study.fullstack.auth.config;

import com.study.fullstack.auth.entity.AdminAuditLogEntity;
import com.study.fullstack.auth.entity.CompanyEntity;
import com.study.fullstack.auth.entity.LearnerPreferenceEntity;
import com.study.fullstack.auth.entity.UserEntity;
import com.study.fullstack.auth.repository.AdminAuditLogJpaRepository;
import com.study.fullstack.auth.repository.CompanyJpaRepository;
import com.study.fullstack.auth.repository.LearnerPreferenceJpaRepository;
import com.study.fullstack.auth.repository.UserJpaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.List;

/**
 * Nạp idempotent 4 tài khoản QA/Demo và mục tiêu học tập mặc định theo SRS v2.8.0
 * trong pha SmartInitializingSingleton (trước khi WebServer mở cổng nhận request).
 */
@Component
public class AuthDemoDataInitializer implements SmartInitializingSingleton {

    private static final Logger log = LoggerFactory.getLogger(AuthDemoDataInitializer.class);

    private final AuthProperties properties;
    private final UserJpaRepository userRepository;
    private final CompanyJpaRepository companyRepository;
    private final LearnerPreferenceJpaRepository preferenceRepository;
    private final AdminAuditLogJpaRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final TransactionTemplate transactionTemplate;

    public AuthDemoDataInitializer(
            AuthProperties properties,
            UserJpaRepository userRepository,
            CompanyJpaRepository companyRepository,
            LearnerPreferenceJpaRepository preferenceRepository,
            AdminAuditLogJpaRepository auditLogRepository,
            PasswordEncoder passwordEncoder,
            TransactionTemplate transactionTemplate
    ) {
        this.properties = properties;
        this.userRepository = userRepository;
        this.companyRepository = companyRepository;
        this.preferenceRepository = preferenceRepository;
        this.auditLogRepository = auditLogRepository;
        this.passwordEncoder = passwordEncoder;
        this.transactionTemplate = transactionTemplate;
    }

    @Override
    public void afterSingletonsInstantiated() {
        if (!properties.isSeedDemoUsers()) {
            return;
        }

        Integer createdCount = transactionTemplate.execute(status -> {
            int count = 0;
            count += seedUserAndPreference(
                    "learner@fullstack.local",
                    "Study@2026",
                    "Nguyễn Minh Anh",
                    "ROLE_LEARNER",
                    null,
                    "Fullstack Developer (Java 21 & React)",
                    "Đang ôn tập kiến trúc Spring Cloud Microservices, tối ưu JPA/PostgreSQL và React Fiber.",
                    "https://github.com/minhanh-dev",
                    "Fullstack Engineer",
                    List.of("Java 21", "TypeScript", "PostgreSQL SQL"),
                    "Middle",
                    true
            );
            count += seedUserAndPreference(
                    "fresh.learner@fullstack.local",
                    "Study@2026",
                    "Phạm Gia Huy",
                    "ROLE_LEARNER",
                    null,
                    "Junior Backend Developer",
                    "Đặt mục tiêu nâng cao kỹ năng Spring Boot và hệ thống phân tán.",
                    null,
                    "Backend Engineer",
                    List.of("Java 21"),
                    "Junior",
                    false
            );
            count += seedUserAndPreference(
                    "hr@vietfin.vn",
                    "Recruiter@2026",
                    "Trần Thu Hà",
                    "ROLE_RECRUITER",
                    "VietFin Tech",
                    "Technical Recruiter tại VietFin Tech",
                    "Phụ trách tuyển dụng kỹ sư Java Backend và Fullstack cho khối thanh toán.",
                    null,
                    "Backend Engineer",
                    List.of("Java 21"),
                    "Middle",
                    true
            );
            count += seedUserAndPreference(
                    "admin@fullstack.local",
                    "Admin@2026",
                    "Lê Quốc Quản",
                    "ROLE_ADMIN",
                    null,
                    "Platform Administrator",
                    "Quản trị hệ thống học liệu Knowledge Base và kiểm duyệt doanh nghiệp.",
                    null,
                    "Fullstack Engineer",
                    List.of("Java 21", "TypeScript"),
                    "Senior",
                    true
            );
            count += seedUserAndPreference(
                    "talent@cloudscale.io",
                    "Recruiter@2026",
                    "Đỗ Minh Tuấn",
                    "ROLE_RECRUITER",
                    "CloudScale Labs",
                    "Hiring Lead tại CloudScale Labs",
                    "Phụ trách tuyển dụng kỹ sư Fullstack React/TypeScript và Backend Java.",
                    null,
                    "Fullstack Engineer",
                    List.of("TypeScript", "Java 21"),
                    "Middle",
                    true
            );
            seedDemoCompany("hr@vietfin.vn", "VietFin Tech", "vietfin.vn", "VERIFIED",
                    "Đã xác thực tên miền doanh nghiệp @vietfin.vn và thông tin đại diện HR.");
            seedDemoCompany("talent@cloudscale.io", "CloudScale Labs", "cloudscale.io", "PENDING", null);
            seedInitialAuditLogs();
            return count;
        });

        if (createdCount != null && createdCount > 0) {
            log.info("Initialized {} demo/QA user account(s) for auth-service.", createdCount);
        }
    }

    private void seedDemoCompany(
            String ownerEmail,
            String companyName,
            String domain,
            String verificationStatus,
            String reviewedReason
    ) {
        UserEntity owner = userRepository.findByEmailIgnoreCase(ownerEmail).orElse(null);
        if (owner == null) {
            return;
        }
        if (companyRepository.findFirstByOwnerUser_IdOrderByCreatedAtAsc(owner.getId()).isPresent()) {
            return;
        }
        if (companyRepository.findByDomainIgnoreCase(domain).isPresent()) {
            return;
        }
        CompanyEntity company = new CompanyEntity();
        company.setName(companyName);
        company.setDomain(domain);
        company.setVerificationStatus(verificationStatus);
        company.setOwnerUser(owner);
        company.setReviewedReason(reviewedReason);
        if ("VERIFIED".equalsIgnoreCase(verificationStatus)) {
            company.setVerifiedAt(Instant.now());
        }
        companyRepository.save(company);
    }

    private void seedInitialAuditLogs() {
        if (auditLogRepository.count() > 0) {
            return;
        }
        UserEntity admin = userRepository.findByEmailIgnoreCase("admin@fullstack.local").orElse(null);
        AdminAuditLogEntity log1 = new AdminAuditLogEntity();
        log1.setActorAdminId(admin != null ? admin.getId() : null);
        log1.setActorEmail("admin@fullstack.local");
        log1.setActorName("Lê Quốc Quản");
        log1.setAction("COMPANY_VERIFIED");
        log1.setTargetType("COMPANY");
        log1.setTargetLabel("VietFin Tech (vietfin.vn)");
        log1.setReason("Đã xác thực tên miền doanh nghiệp @vietfin.vn và người đại diện HR.");
        log1.setBeforeSnapshotJson("{\"verificationStatus\":\"PENDING\"}");
        log1.setAfterSnapshotJson("{\"verificationStatus\":\"VERIFIED\"}");
        log1.setIpAddress("127.0.0.1");
        auditLogRepository.save(log1);

        AdminAuditLogEntity log2 = new AdminAuditLogEntity();
        log2.setActorAdminId(admin != null ? admin.getId() : null);
        log2.setActorEmail("admin@fullstack.local");
        log2.setActorName("Lê Quốc Quản");
        log2.setAction("SYSTEM_CONTROL_PLANE_READY");
        log2.setTargetType("KNOWLEDGE_SYNC");
        log2.setTargetLabel("knowledge-base/**/*.md");
        log2.setReason("Khởi tạo Cổng Quản trị và cơ chế bảo vệ dữ liệu dual-source.");
        log2.setBeforeSnapshotJson("{}");
        log2.setAfterSnapshotJson("{\"status\":\"READY\"}");
        log2.setIpAddress("127.0.0.1");
        auditLogRepository.save(log2);
    }

    private int seedUserAndPreference(
            String email,
            String rawPassword,
            String fullName,
            String role,
            String companyName,
            String headline,
            String bio,
            String githubUrl,
            String targetRole,
            List<String> preferredLanguages,
            String targetLevel,
            boolean onboardingCompleted
    ) {
        int created = 0;
        UserEntity user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (user == null) {
            user = new UserEntity();
            user.setEmail(email);
            user.setPasswordHash(passwordEncoder.encode(rawPassword));
            user.setFullName(fullName);
            user.setRole(role);
            user.setCompanyName(companyName);
            user.setHeadline(headline);
            user.setBio(bio);
            user.setGithubUrl(githubUrl);
            user.setEmailVerified(true);
            user = userRepository.save(user);
            created = 1;
        }

        if (!preferenceRepository.existsById(user.getId())) {
            LearnerPreferenceEntity pref = new LearnerPreferenceEntity();
            pref.setUserId(user.getId());
            pref.setTargetRole(targetRole);
            pref.setPreferredLanguages(preferredLanguages);
            pref.setTargetLevel(targetLevel);
            pref.setOnboardingCompleted(onboardingCompleted);
            preferenceRepository.save(pref);
        }

        return created;
    }
}
