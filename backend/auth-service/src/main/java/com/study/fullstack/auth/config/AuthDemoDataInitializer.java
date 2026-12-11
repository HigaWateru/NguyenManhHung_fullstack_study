package com.study.fullstack.auth.config;

import com.study.fullstack.auth.entity.UserEntity;
import com.study.fullstack.auth.repository.UserJpaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Nạp idempotent 4 tài khoản QA/Demo chuẩn theo SRS v2.8.0 và DEMO_SEED_GUIDE
 * trong pha SmartInitializingSingleton (trước khi WebServer mở cổng nhận request)
 * để tránh race condition khi đăng nhập ngay sau khi /actuator/health báo UP.
 */
@Component
public class AuthDemoDataInitializer implements SmartInitializingSingleton {

    private static final Logger log = LoggerFactory.getLogger(AuthDemoDataInitializer.class);

    private final AuthProperties properties;
    private final UserJpaRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TransactionTemplate transactionTemplate;

    public AuthDemoDataInitializer(
            AuthProperties properties,
            UserJpaRepository userRepository,
            PasswordEncoder passwordEncoder,
            TransactionTemplate transactionTemplate
    ) {
        this.properties = properties;
        this.userRepository = userRepository;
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
            count += seedUserIfMissing(
                    "learner@fullstack.local",
                    "Study@2026",
                    "Nguyễn Minh Anh",
                    "ROLE_LEARNER",
                    null,
                    "Fullstack Developer (Java 21 & React)",
                    "Đang ôn tập kiến trúc Spring Cloud Microservices, tối ưu JPA/PostgreSQL và React Fiber.",
                    "https://github.com/minhanh-dev"
            );
            count += seedUserIfMissing(
                    "fresh.learner@fullstack.local",
                    "Study@2026",
                    "Phạm Gia Huy",
                    "ROLE_LEARNER",
                    null,
                    "Junior Backend Developer",
                    "Đặt mục tiêu nâng cao kỹ năng Spring Boot và hệ thống phân tán.",
                    null
            );
            count += seedUserIfMissing(
                    "hr@vietfin.vn",
                    "Recruiter@2026",
                    "Trần Thu Hà",
                    "ROLE_RECRUITER",
                    "VietFin Tech",
                    "Technical Recruiter tại VietFin Tech",
                    "Phụ trách tuyển dụng kỹ sư Java Backend và Fullstack cho khối thanh toán.",
                    null
            );
            count += seedUserIfMissing(
                    "admin@fullstack.local",
                    "Admin@2026",
                    "Lê Quốc Quản",
                    "ROLE_ADMIN",
                    null,
                    "Platform Administrator",
                    "Quản trị hệ thống học liệu Knowledge Base và kiểm duyệt doanh nghiệp.",
                    null
            );
            return count;
        });

        if (createdCount != null && createdCount > 0) {
            log.info("Initialized {} demo/QA user account(s) for auth-service.", createdCount);
        }
    }

    private int seedUserIfMissing(
            String email,
            String rawPassword,
            String fullName,
            String role,
            String companyName,
            String headline,
            String bio,
            String githubUrl
    ) {
        if (userRepository.existsByEmailIgnoreCase(email)) {
            return 0;
        }
        UserEntity user = new UserEntity();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setFullName(fullName);
        user.setRole(role);
        user.setCompanyName(companyName);
        user.setHeadline(headline);
        user.setBio(bio);
        user.setGithubUrl(githubUrl);
        user.setEmailVerified(true);
        userRepository.save(user);
        return 1;
    }
}
