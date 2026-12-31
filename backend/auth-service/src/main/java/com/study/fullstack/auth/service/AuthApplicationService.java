package com.study.fullstack.auth.service;

import com.study.fullstack.auth.config.AuthProperties;
import com.study.fullstack.auth.entity.CompanyEntity;
import com.study.fullstack.auth.entity.LearnerPreferenceEntity;
import com.study.fullstack.auth.entity.OAuth2AccountEntity;
import com.study.fullstack.auth.entity.OAuth2ExchangeCodeEntity;
import com.study.fullstack.auth.entity.RefreshTokenEntity;
import com.study.fullstack.auth.entity.UserEntity;
import com.study.fullstack.auth.exception.AuthProblemException;
import com.study.fullstack.auth.model.AuthDtos.*;
import com.study.fullstack.auth.repository.CompanyJpaRepository;
import com.study.fullstack.auth.repository.LearnerPreferenceJpaRepository;
import com.study.fullstack.auth.repository.OAuth2AccountJpaRepository;
import com.study.fullstack.auth.repository.OAuth2ExchangeCodeJpaRepository;
import com.study.fullstack.auth.repository.RefreshTokenJpaRepository;
import com.study.fullstack.auth.repository.UserJpaRepository;
import com.study.fullstack.common.exception.ResourceNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthApplicationService {

    private static final long OAUTH_EXCHANGE_TTL_SECONDS = 60;
    private static final int MAX_AVATAR_URL_LENGTH = 500;
    private static final List<String> ALLOWED_LEVELS = List.of("Fresher", "Junior", "Middle", "Senior");

    private final UserJpaRepository userRepository;
    private final CompanyJpaRepository companyRepository;
    private final LearnerPreferenceJpaRepository preferenceRepository;
    private final OAuth2AccountJpaRepository oauth2AccountRepository;
    private final RefreshTokenJpaRepository refreshTokenRepository;
    private final OAuth2ExchangeCodeJpaRepository exchangeCodeRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtTokenService;
    private final AuthProperties properties;
    private final CloudinaryAvatarService cloudinaryAvatarService;

    public AuthApplicationService(
            UserJpaRepository userRepository,
            CompanyJpaRepository companyRepository,
            LearnerPreferenceJpaRepository preferenceRepository,
            OAuth2AccountJpaRepository oauth2AccountRepository,
            RefreshTokenJpaRepository refreshTokenRepository,
            OAuth2ExchangeCodeJpaRepository exchangeCodeRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenService jwtTokenService,
            AuthProperties properties,
            CloudinaryAvatarService cloudinaryAvatarService
    ) {
        this.userRepository = userRepository;
        this.companyRepository = companyRepository;
        this.preferenceRepository = preferenceRepository;
        this.oauth2AccountRepository = oauth2AccountRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.exchangeCodeRepository = exchangeCodeRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenService = jwtTokenService;
        this.properties = properties;
        this.cloudinaryAvatarService = cloudinaryAvatarService;
    }

    @Transactional
    public IssuedSession register(RegisterRequest request, String userAgent) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new AuthProblemException(
                    HttpStatus.CONFLICT,
                    "email-already-exists",
                    "Email đã được đăng ký",
                    "Email này đã được đăng ký trước đó. Hãy đăng nhập hoặc sử dụng OAuth2."
            );
        }

        validatePasswordStrength(request.password());

        String normalizedRole = "ROLE_RECRUITER".equalsIgnoreCase(request.role())
                ? "ROLE_RECRUITER"
                : "ROLE_LEARNER";

        String companyName = null;
        String resolvedCompanyDomain = null;
        if ("ROLE_RECRUITER".equals(normalizedRole)) {
            if (request.companyName() == null || request.companyName().trim().length() < 2) {
                throw new AuthProblemException(
                        HttpStatus.BAD_REQUEST,
                        "company-name-required",
                        "Thiếu tên doanh nghiệp",
                        "Tài khoản Nhà tuyển dụng cần tên doanh nghiệp hợp lệ (tối thiểu 2 ký tự)."
                );
            }
            companyName = request.companyName().trim();
            if (request.companyDomain() != null && !request.companyDomain().isBlank()) {
                resolvedCompanyDomain = normalizeCompanyDomain(request.companyDomain());
            } else {
                int atIndex = normalizedEmail.indexOf('@');
                resolvedCompanyDomain = atIndex >= 0
                        ? normalizeCompanyDomain(normalizedEmail.substring(atIndex + 1))
                        : "company.local";
            }
            if (companyRepository.findByDomainIgnoreCase(resolvedCompanyDomain).isPresent()) {
                throw new AuthProblemException(
                        HttpStatus.CONFLICT,
                        "company-domain-already-registered",
                        "Tên miền doanh nghiệp đã tồn tại",
                        "Tên miền doanh nghiệp này đã được đăng ký trước đó. Vui lòng dùng tên miền khác hoặc liên hệ quản trị viên."
                );
            }
        }

        UserEntity user = new UserEntity();
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFullName(request.fullName().trim());
        user.setRole(normalizedRole);
        user.setCompanyName(companyName);
        user.setEmailVerified(false);
        user = userRepository.save(user);

        if ("ROLE_RECRUITER".equals(normalizedRole)) {
            CompanyEntity company = new CompanyEntity();
            company.setName(companyName);
            company.setDomain(resolvedCompanyDomain);
            company.setVerificationStatus("PENDING");
            company.setOwnerUser(user);
            companyRepository.save(company);
        }

        return createSession(user, UUID.randomUUID(), false, userAgent);
    }

    @Transactional(noRollbackFor = AuthProblemException.class)
    public IssuedSession login(LoginRequest request, String userAgent) {
        String normalizedEmail = request.email().trim().toLowerCase();
        UserEntity user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new AuthProblemException(
                        HttpStatus.UNAUTHORIZED,
                        "invalid-credentials",
                        "Thông tin đăng nhập không hợp lệ",
                        "Email hoặc mật khẩu không chính xác."
                ));

        Instant now = Instant.now();
        if ("DISABLED".equalsIgnoreCase(user.getAccountStatus())) {
            throw new AuthProblemException(
                    HttpStatus.FORBIDDEN,
                    "account-disabled",
                    "Tài khoản đã bị vô hiệu hóa",
                    "Tài khoản của bạn đã bị Quản trị viên vô hiệu hóa."
            );
        }
        if ("LOCKED".equalsIgnoreCase(user.getAccountStatus())) {
            throw new AuthProblemException(
                    HttpStatus.LOCKED,
                    "account-locked-by-admin",
                    "Tài khoản đang bị tạm khóa",
                    "Tài khoản của bạn đang bị Quản trị viên tạm khóa. Vui lòng liên hệ quản trị viên để mở khóa."
            );
        }
        if (user.getLockedUntil() != null) {
            if (user.getLockedUntil().isAfter(now)) {
                long retryAfterSeconds = Math.max(1L, ChronoUnit.SECONDS.between(now, user.getLockedUntil()));
                throw new AuthProblemException(
                        HttpStatus.LOCKED,
                        "account-locked",
                        "Tài khoản tạm khóa",
                        "Tài khoản tạm khóa " + properties.getLockDurationMinutes()
                                + " phút do nhập sai mật khẩu quá " + properties.getMaxFailedAttempts()
                                + " lần liên tiếp.",
                        retryAfterSeconds,
                        Map.of("lockedUntil", user.getLockedUntil().toString())
                );
            }
            user.setFailedLoginAttempts(0);
            user.setLockedUntil(null);
        }

        int maxAttempts = Math.max(1, properties.getMaxFailedAttempts());
        long lockMinutes = Math.max(1L, properties.getLockDurationMinutes());
        if (user.getPasswordHash() == null || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            int nextAttempts = user.getFailedLoginAttempts() + 1;
            user.setFailedLoginAttempts(nextAttempts);
            if (nextAttempts >= maxAttempts) {
                Instant lockedUntil = now.plus(lockMinutes, ChronoUnit.MINUTES);
                user.setLockedUntil(lockedUntil);
                userRepository.save(user);
                throw new AuthProblemException(
                        HttpStatus.LOCKED,
                        "account-locked",
                        "Tài khoản tạm khóa",
                        "Tài khoản tạm khóa " + lockMinutes
                                + " phút do nhập sai mật khẩu quá " + maxAttempts + " lần liên tiếp.",
                        lockMinutes * 60L,
                        Map.of("lockedUntil", lockedUntil.toString())
                );
            }
            userRepository.save(user);
            int remainingAttempts = Math.max(0, maxAttempts - nextAttempts);
            throw new AuthProblemException(
                    HttpStatus.UNAUTHORIZED,
                    "invalid-credentials",
                    "Thông tin đăng nhập không hợp lệ",
                    "Email hoặc mật khẩu không chính xác.",
                    null,
                    Map.of("remainingAttempts", remainingAttempts)
            );
        }

        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.setLastLoginAt(now);
        userRepository.save(user);

        return createSession(user, UUID.randomUUID(), request.rememberMe(), userAgent);
    }

    @Transactional(noRollbackFor = AuthProblemException.class)
    public IssuedSession refresh(String rawRefreshToken, String userAgent) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new AuthProblemException(
                    HttpStatus.UNAUTHORIZED,
                    "refresh-token-missing",
                    "Thiếu Refresh Token",
                    "Không tìm thấy cookie phiên đăng nhập. Vui lòng đăng nhập lại."
            );
        }

        String hash = jwtTokenService.sha256Hex(rawRefreshToken);
        RefreshTokenEntity existing = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new AuthProblemException(
                        HttpStatus.UNAUTHORIZED,
                        "refresh-token-invalid",
                        "Refresh Token không hợp lệ",
                        "Phiên đăng nhập không tồn tại hoặc đã bị thu hồi."
                ));

        if (existing.isRevoked()) {
            // Reuse Detection: thu hồi toàn bộ chuỗi phiên để bảo vệ tài khoản
            refreshTokenRepository.revokeFamily(existing.getTokenFamilyId());
            throw new AuthProblemException(
                    HttpStatus.UNAUTHORIZED,
                    "refresh-token-reuse-detected",
                    "Phát hiện sử dụng lại Refresh Token",
                    "Refresh Token đã sử dụng trước đó. Toàn bộ chuỗi phiên đã bị thu hồi để bảo mật."
            );
        }

        if (existing.getExpiresAt().isBefore(Instant.now())) {
            existing.setRevoked(true);
            refreshTokenRepository.save(existing);
            throw new AuthProblemException(
                    HttpStatus.UNAUTHORIZED,
                    "refresh-token-expired",
                    "Refresh Token đã hết hạn",
                    "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
            );
        }

        UserEntity user = existing.getUser();
        if ("DISABLED".equalsIgnoreCase(user.getAccountStatus()) || "LOCKED".equalsIgnoreCase(user.getAccountStatus())) {
            refreshTokenRepository.revokeFamily(existing.getTokenFamilyId());
            throw new AuthProblemException(
                    HttpStatus.FORBIDDEN,
                    "account-status-restricted",
                    "Phiên bị thu hồi do trạng thái tài khoản",
                    "Tài khoản hiện đang bị khóa hoặc vô hiệu hóa."
            );
        }

        existing.setRevoked(true);
        refreshTokenRepository.save(existing);

        return createSession(user, existing.getTokenFamilyId(), existing.isRememberMe(), userAgent);
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        String hash = jwtTokenService.sha256Hex(rawRefreshToken);
        refreshTokenRepository.findByTokenHash(hash).ifPresent(token -> {
            token.setRevoked(true);
            refreshTokenRepository.save(token);
        });
    }

    @Transactional
    public void logoutAll(UUID userId) {
        refreshTokenRepository.revokeAllForUser(userId);
    }

    @Transactional
    public OAuth2CallbackSession handleOAuth2Callback(
            String provider,
            String providerUserId,
            String email,
            boolean emailVerified,
            String fullName,
            String avatarUrl,
            String userAgent
    ) {
        String normalizedProvider = provider.trim().toUpperCase();
        Optional<OAuth2AccountEntity> linkedAccount =
                oauth2AccountRepository.findByProviderAndProviderUserId(normalizedProvider, providerUserId);

        UserEntity user;
        if (linkedAccount.isPresent()) {
            user = linkedAccount.get().getUser();
        } else {
            String effectiveEmail = (email != null && !email.isBlank())
                    ? email.trim().toLowerCase()
                    : normalizedProvider.toLowerCase() + "_" + providerUserId + "@oauth.fullstack.local";

            Optional<UserEntity> existingByEmail = emailVerified
                    ? userRepository.findByEmailIgnoreCase(effectiveEmail)
                    : Optional.empty();

            if (existingByEmail.isPresent()) {
                user = existingByEmail.get();
            } else {
                user = new UserEntity();
                user.setEmail(effectiveEmail);
                user.setFullName((fullName != null && !fullName.isBlank()) ? fullName.trim() : "Developer");
                user.setAvatarUrl(avatarUrl);
                user.setRole("ROLE_LEARNER");
                user.setEmailVerified(emailVerified);
                user = userRepository.save(user);
            }

            OAuth2AccountEntity account = new OAuth2AccountEntity();
            account.setUser(user);
            account.setProvider(normalizedProvider);
            account.setProviderUserId(providerUserId);
            account.setProviderEmail(effectiveEmail);
            oauth2AccountRepository.save(account);
        }

        IssuedSession issued = createSession(user, UUID.randomUUID(), true, userAgent);

        String rawExchangeCode = jwtTokenService.generateOpaqueToken();
        OAuth2ExchangeCodeEntity codeEntity = new OAuth2ExchangeCodeEntity();
        codeEntity.setCodeHash(jwtTokenService.sha256Hex(rawExchangeCode));
        codeEntity.setUser(user);
        codeEntity.setUsed(false);
        codeEntity.setExpiresAt(Instant.now().plusSeconds(OAUTH_EXCHANGE_TTL_SECONDS));
        exchangeCodeRepository.save(codeEntity);

        return new OAuth2CallbackSession(
                rawExchangeCode,
                issued.rawRefreshToken(),
                issued.refreshMaxAgeSeconds()
        );
    }

    @Transactional(noRollbackFor = AuthProblemException.class)
    public AuthTokenResponse exchangeOAuth2Code(String rawCode) {
        String codeHash = jwtTokenService.sha256Hex(rawCode);
        OAuth2ExchangeCodeEntity codeEntity = exchangeCodeRepository.findByCodeHash(codeHash)
                .orElseThrow(() -> new AuthProblemException(
                        HttpStatus.UNAUTHORIZED,
                        "oauth2-code-invalid",
                        "Mã OAuth2 không hợp lệ",
                        "Mã đổi phiên OAuth2 không tồn tại."
                ));

        if (codeEntity.isUsed() || codeEntity.getExpiresAt().isBefore(Instant.now())) {
            throw new AuthProblemException(
                    HttpStatus.UNAUTHORIZED,
                    "oauth2-code-expired",
                    "Mã OAuth2 đã hết hạn",
                    "Mã đổi phiên OAuth2 đã được sử dụng hoặc quá 60 giây. Vui lòng đăng nhập lại."
            );
        }

        codeEntity.setUsed(true);
        exchangeCodeRepository.save(codeEntity);

        UserEntity user = codeEntity.getUser();
        CompanyEntity company = findCompanyForUser(user.getId());
        String accessToken = jwtTokenService.issueAccessToken(user, company);
        return new AuthTokenResponse(
                accessToken,
                "Bearer",
                properties.getAccessTokenTtlSeconds(),
                toUserDto(user, company)
        );
    }

    @Transactional(readOnly = true)
    public AuthUserDto getProfile(UUID userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId.toString()));
        return toUserDto(user);
    }

    @Transactional(noRollbackFor = AuthProblemException.class)
    public AuthUserDto setPassword(UUID userId, SetPasswordRequest request) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId.toString()));
        if (user.getPasswordHash() != null) {
            throw new AuthProblemException(
                    HttpStatus.CONFLICT,
                    "password-already-set",
                    "Tài khoản đã có mật khẩu cục bộ",
                    "Tài khoản này đã kích hoạt mật khẩu cục bộ. Hãy sử dụng chức năng Đổi mật khẩu."
            );
        }
        validatePasswordStrength(request.newPassword());
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user = userRepository.save(user);
        return toUserDto(user);
    }

    @Transactional(readOnly = true)
    public CompanySummaryDto getMyCompany(UUID userId) {
        CompanyEntity company = findCompanyForUser(userId);
        if (company == null) {
            throw new ResourceNotFoundException("Company", userId.toString());
        }
        return toCompanyDto(company);
    }

    @Transactional(noRollbackFor = AuthProblemException.class)
    public CompanyUpgradeResponse registerOrUpdateMyCompany(UUID userId, CompanyRegistrationRequest request) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId.toString()));

        String normalizedName = request.name().trim();
        if (normalizedName.length() < 2) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "company-name-required",
                    "Thiếu tên doanh nghiệp",
                    "Tên doanh nghiệp cần tối thiểu 2 ký tự."
            );
        }
        String normalizedDomain = normalizeCompanyDomain(request.domain());
        String normalizedLogoUrl = request.logoUrl() != null ? normalizeAvatarUrl(request.logoUrl()) : null;

        if (companyRepository.existsByDomainIgnoreCaseAndOwnerUser_IdNot(normalizedDomain, userId)) {
            throw new AuthProblemException(
                    HttpStatus.CONFLICT,
                    "company-domain-already-registered",
                    "Tên miền doanh nghiệp đã tồn tại",
                    "Tên miền doanh nghiệp này đã thuộc về một tài khoản khác."
            );
        }

        CompanyEntity company = findCompanyForUser(userId);
        if (company != null) {
            if ("VERIFIED".equalsIgnoreCase(company.getVerificationStatus())) {
                throw new AuthProblemException(
                        HttpStatus.CONFLICT,
                        "company-already-verified",
                        "Doanh nghiệp đã được xác minh",
                        "Hồ sơ doanh nghiệp đã được xác minh. Vui lòng liên hệ quản trị viên khi cần đổi tên miền."
                );
            }
            company.setName(normalizedName);
            company.setDomain(normalizedDomain);
            if (request.logoUrl() != null) {
                company.setLogoUrl(normalizedLogoUrl);
            }
            company.setVerificationStatus("PENDING");
            company.setVerifiedAt(null);
        } else {
            company = new CompanyEntity();
            company.setName(normalizedName);
            company.setDomain(normalizedDomain);
            company.setLogoUrl(normalizedLogoUrl);
            company.setVerificationStatus("PENDING");
            company.setOwnerUser(user);
        }
        company = companyRepository.save(company);

        user.setCompanyName(company.getName());
        if ("ROLE_LEARNER".equals(user.getRole())) {
            user.setRole("ROLE_RECRUITER");
        }
        user = userRepository.save(user);

        String accessToken = jwtTokenService.issueAccessToken(user, company);
        AuthTokenResponse session = new AuthTokenResponse(
                accessToken,
                "Bearer",
                properties.getAccessTokenTtlSeconds(),
                toUserDto(user, company)
        );
        return new CompanyUpgradeResponse(toCompanyDto(company), session);
    }

    @Transactional(noRollbackFor = AuthProblemException.class)
    public CompanySummaryDto verifyCompany(UUID companyId, VerifyCompanyRequest request) {
        String targetStatus = request.status().trim().toUpperCase();
        if (!"VERIFIED".equals(targetStatus) && !"REJECTED".equals(targetStatus)) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "invalid-verification-status",
                    "Trạng thái xác minh không hợp lệ",
                    "Trạng thái xác minh doanh nghiệp chỉ chấp nhận VERIFIED hoặc REJECTED."
            );
        }

        CompanyEntity company = companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Company", companyId.toString()));
        company.setVerificationStatus(targetStatus);
        company.setVerifiedAt("VERIFIED".equals(targetStatus) ? Instant.now() : null);
        company = companyRepository.save(company);
        return toCompanyDto(company);
    }

    @Transactional
    public AuthUserDto updateProfile(UUID userId, UpdateProfileRequest request) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId.toString()));

        String trimmedFullName = request.fullName().trim();
        if (trimmedFullName.length() < 2) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "invalid-full-name",
                    "Họ và tên không hợp lệ",
                    "Họ và tên phải có ít nhất 2 ký tự."
            );
        }
        user.setFullName(trimmedFullName);

        if (request.avatarUrl() != null) {
            String nextAvatarUrl = normalizeAvatarUrl(request.avatarUrl());
            if (!java.util.Objects.equals(nextAvatarUrl, user.getAvatarUrl()) && user.getAvatarPublicId() != null) {
                cloudinaryAvatarService.deleteAsset(user.getAvatarPublicId());
                user.setAvatarPublicId(null);
            }
            user.setAvatarUrl(nextAvatarUrl);
        }
        user.setHeadline(trimToNull(request.headline()));
        user.setBio(trimToNull(request.bio()));
        user.setCompanyName(trimToNull(request.companyName()));
        user.setGithubUrl(normalizeHttpUrl(request.githubUrl(), "GitHub"));
        user.setLinkedinUrl(normalizeHttpUrl(request.linkedinUrl(), "LinkedIn"));

        user = userRepository.save(user);
        return toUserDto(user);
    }

    @Transactional
    public AuthUserDto uploadAvatar(UUID userId, MultipartFile file) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId.toString()));

        CloudinaryAvatarService.CloudinaryUploadResult uploaded = cloudinaryAvatarService.uploadAvatar(userId, file);
        String oldPublicId = user.getAvatarPublicId();
        if (oldPublicId != null && !oldPublicId.equals(uploaded.publicId())) {
            cloudinaryAvatarService.deleteAsset(oldPublicId);
        }

        user.setAvatarUrl(uploaded.secureUrl());
        user.setAvatarPublicId(uploaded.publicId());
        user = userRepository.save(user);
        return toUserDto(user);
    }

    @Transactional
    public AuthUserDto deleteAvatar(UUID userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId.toString()));

        if (user.getAvatarPublicId() != null) {
            cloudinaryAvatarService.deleteAsset(user.getAvatarPublicId());
        }
        user.setAvatarUrl(null);
        user.setAvatarPublicId(null);
        user = userRepository.save(user);
        return toUserDto(user);
    }

    @Transactional(noRollbackFor = AuthProblemException.class)
    public void changePassword(UUID userId, ChangePasswordRequest request) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId.toString()));

        if (user.getPasswordHash() == null
                || !passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new AuthProblemException(
                    HttpStatus.UNAUTHORIZED,
                    "invalid-current-password",
                    "Mật khẩu hiện tại không đúng",
                    "Mật khẩu hiện tại bạn nhập chưa khớp với tài khoản."
            );
        }

        validatePasswordStrength(request.newPassword());
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public LearnerPreferencesDto getPreferences(UUID userId) {
        return preferenceRepository.findById(userId)
                .map(pref -> new LearnerPreferencesDto(
                        pref.getTargetRole(),
                        pref.getPreferredLanguages(),
                        pref.getTargetLevel(),
                        pref.isOnboardingCompleted()
                ))
                .orElseGet(() -> new LearnerPreferencesDto(
                        "Fullstack Engineer",
                        List.of("Java 21", "TypeScript"),
                        "Middle",
                        false
                ));
    }

    @Transactional
    public LearnerPreferencesDto savePreferences(UUID userId, UpdatePreferencesRequest request) {
        if (!userRepository.existsById(userId)) {
            throw new ResourceNotFoundException("User", userId.toString());
        }

        String normalizedLevel = ALLOWED_LEVELS.stream()
                .filter(lvl -> lvl.equalsIgnoreCase(request.targetLevel().trim()))
                .findFirst()
                .orElseThrow(() -> new AuthProblemException(
                        HttpStatus.BAD_REQUEST,
                        "invalid-target-level",
                        "Cấp độ chưa hợp lệ",
                        "Cấp độ phải thuộc một trong các giá trị: Fresher, Junior, Middle, Senior."
                ));

        List<String> normalizedLanguages = request.preferredLanguages().stream()
                .filter(lang -> lang != null && !lang.isBlank())
                .map(String::trim)
                .distinct()
                .toList();
        if (normalizedLanguages.isEmpty()) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "preferred-languages-empty",
                    "Thiếu ngôn ngữ ưu tiên",
                    "Vui lòng chọn ít nhất 1 ngôn ngữ hoặc công nghệ ưu tiên."
            );
        }

        LearnerPreferenceEntity pref = preferenceRepository.findById(userId)
                .orElseGet(() -> {
                    LearnerPreferenceEntity created = new LearnerPreferenceEntity();
                    created.setUserId(userId);
                    return created;
                });
        pref.setTargetRole(request.targetRole().trim());
        pref.setPreferredLanguages(normalizedLanguages);
        pref.setTargetLevel(normalizedLevel);
        pref.setOnboardingCompleted(request.onboardingCompleted() != null ? request.onboardingCompleted() : true);
        pref = preferenceRepository.save(pref);

        return new LearnerPreferencesDto(
                pref.getTargetRole(),
                pref.getPreferredLanguages(),
                pref.getTargetLevel(),
                pref.isOnboardingCompleted()
        );
    }

    private IssuedSession createSession(UserEntity user, UUID familyId, boolean rememberMe, String userAgent) {
        CompanyEntity company = findCompanyForUser(user.getId());
        String accessToken = jwtTokenService.issueAccessToken(user, company);
        String rawRefreshToken = jwtTokenService.generateOpaqueToken();

        long ttlDays = rememberMe ? properties.getRememberMeTtlDays() : properties.getRefreshTokenTtlDays();
        long maxAgeSeconds = ttlDays * 24L * 3600L;

        RefreshTokenEntity rt = new RefreshTokenEntity();
        rt.setUser(user);
        rt.setTokenFamilyId(familyId);
        rt.setTokenHash(jwtTokenService.sha256Hex(rawRefreshToken));
        rt.setRevoked(false);
        rt.setRememberMe(rememberMe);
        rt.setUserAgent(userAgent != null && userAgent.length() > 280 ? userAgent.substring(0, 280) : userAgent);
        rt.setExpiresAt(Instant.now().plus(ttlDays, ChronoUnit.DAYS));
        refreshTokenRepository.save(rt);

        AuthTokenResponse response = new AuthTokenResponse(
                accessToken,
                "Bearer",
                properties.getAccessTokenTtlSeconds(),
                toUserDto(user, company)
        );
        return new IssuedSession(response, rawRefreshToken, maxAgeSeconds);
    }

    private AuthUserDto toUserDto(UserEntity user) {
        return toUserDto(user, findCompanyForUser(user.getId()));
    }

    private AuthUserDto toUserDto(UserEntity user, CompanyEntity company) {
        List<String> providers = new ArrayList<>();
        if (user.getPasswordHash() != null) {
            providers.add("LOCAL");
        }
        for (OAuth2AccountEntity linked : oauth2AccountRepository.findByUser_Id(user.getId())) {
            if (!providers.contains(linked.getProvider())) {
                providers.add(linked.getProvider());
            }
        }
        String effectiveCompanyName = user.getCompanyName() != null
                ? user.getCompanyName()
                : (company != null ? company.getName() : null);
        return new AuthUserDto(
                user.getId().toString(),
                user.getEmail(),
                user.getFullName(),
                user.getAvatarUrl(),
                user.getHeadline(),
                user.getBio(),
                user.getGithubUrl(),
                user.getLinkedinUrl(),
                List.of(user.getRole()),
                providers,
                effectiveCompanyName,
                company != null ? company.getId().toString() : null,
                company != null ? company.getDomain() : null,
                company != null ? company.getVerificationStatus() : null
        );
    }

    private CompanyEntity findCompanyForUser(UUID userId) {
        return companyRepository.findFirstByOwnerUser_IdOrderByCreatedAtAsc(userId).orElse(null);
    }

    private CompanySummaryDto toCompanyDto(CompanyEntity company) {
        return new CompanySummaryDto(
                company.getId().toString(),
                company.getName(),
                company.getDomain(),
                company.getLogoUrl(),
                company.getVerificationStatus(),
                company.getVerifiedAt(),
                company.getCreatedAt()
        );
    }

    private String normalizeCompanyDomain(String rawDomain) {
        String value = rawDomain == null ? "" : rawDomain.trim().toLowerCase();
        if (value.startsWith("https://")) {
            value = value.substring("https://".length());
        } else if (value.startsWith("http://")) {
            value = value.substring("http://".length());
        }
        int slashIdx = value.indexOf('/');
        if (slashIdx >= 0) {
            value = value.substring(0, slashIdx);
        }
        if (value.startsWith("www.")) {
            value = value.substring(4);
        }
        if (value.length() < 3 || !value.contains(".") || value.contains(" ")) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "invalid-company-domain",
                    "Tên miền doanh nghiệp chưa hợp lệ",
                    "Vui lòng nhập tên miền doanh nghiệp hợp lệ (ví dụ: vietfin.vn)."
            );
        }
        return value;
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String normalizeHttpUrl(String rawUrl, String fieldLabel) {
        String normalized = trimToNull(rawUrl);
        if (normalized == null) {
            return null;
        }
        String lower = normalized.toLowerCase();
        if (!lower.startsWith("http://") && !lower.startsWith("https://")) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "invalid-profile-url",
                    "Liên kết chưa đúng định dạng",
                    "Liên kết " + fieldLabel + " phải bắt đầu bằng http:// hoặc https://."
            );
        }
        return normalized;
    }

    private String normalizeAvatarUrl(String rawAvatarUrl) {
        String normalized = trimToNull(rawAvatarUrl);
        if (normalized == null) {
            return null;
        }
        String lower = normalized.toLowerCase();
        if (lower.startsWith("data:image/")) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "base64-avatar-not-allowed",
                    "Không lưu ảnh Base64 vào cơ sở dữ liệu",
                    "Hệ thống đã chuyển sang Cloudinary CDN. Vui lòng tải tệp ảnh qua POST /api/v1/users/me/avatar hoặc dán liên kết HTTPS."
            );
        }
        if (normalized.length() > MAX_AVATAR_URL_LENGTH) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "avatar-too-large",
                    "Đường dẫn ảnh vượt giới hạn",
                    "Đường dẫn ảnh đại diện không được vượt quá 500 ký tự."
            );
        }
        if (!lower.startsWith("http://") && !lower.startsWith("https://")) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "invalid-avatar-url",
                    "Ảnh đại diện không hợp lệ",
                    "Ảnh đại diện phải là liên kết http:// hoặc https:// (ví dụ Cloudinary CDN)."
            );
        }
        return normalized;
    }

    private void validatePasswordStrength(String password) {
        boolean hasUpper = password.chars().anyMatch(Character::isUpperCase);
        boolean hasLower = password.chars().anyMatch(Character::isLowerCase);
        boolean hasDigit = password.chars().anyMatch(Character::isDigit);
        if (password.length() < 8 || !hasUpper || !hasLower || !hasDigit) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "weak-password",
                    "Mật khẩu chưa đủ mạnh",
                    "Mật khẩu cần tối thiểu 8 ký tự, bao gồm chữ hoa, chữ thường và chữ số."
            );
        }
    }

    public record OAuth2CallbackSession(
            String oneTimeExchangeCode,
            String rawRefreshToken,
            long refreshMaxAgeSeconds
    ) {
    }
}
