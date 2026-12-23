package com.study.fullstack.auth.config;

import com.study.fullstack.auth.entity.CompanyEntity;
import com.study.fullstack.auth.entity.LearnerPreferenceEntity;
import com.study.fullstack.auth.entity.UserEntity;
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
    private final PasswordEncoder passwordEncoder;
    private final TransactionTemplate transactionTemplate;

    public AuthDemoDataInitializer(
            AuthProperties properties,
            UserJpaRepository userRepository,
            CompanyJpaRepository companyRepository,
            LearnerPreferenceJpaRepository preferenceRepository,
            PasswordEncoder passwordEncoder,
            TransactionTemplate transactionTemplate
    ) {
        this.properties = properties;
        this.userRepository = userRepository;
        this.companyRepository = companyRepository;
        this.preferenceRepository = preferenceRepository;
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
            seedVerifiedDemoCompany("hr@vietfin.vn", "VietFin Tech", "vietfin.vn");
            return count;
        });

        if (createdCount != null && createdCount > 0) {
            log.info("Initialized {} demo/QA user account(s) for auth-service.", createdCount);
        }
    }

    private void seedVerifiedDemoCompany(String ownerEmail, String companyName, String domain) {
        UserEntity owner = userRepository.findByEmailIgnoreCase(ownerEmail).orElse(null);
        if (owner == null) {
            return;
        }
        if (companyRepository.findFirstByOwnerUser_IdOrderByCreatedAtAsc(owner.getId()).isPresent()) {
            return;
        }
        CompanyEntity existingByDomain = companyRepository.findByDomainIgnoreCase(domain).orElse(null);
        if (existingByDomain != null) {
            return;
        }
        CompanyEntity company = new CompanyEntity();
        company.setName(companyName);
        company.setDomain(domain);
        company.setVerificationStatus("VERIFIED");
        company.setOwnerUser(owner);
        company.setVerifiedAt(Instant.now());
        companyRepository.save(company);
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
