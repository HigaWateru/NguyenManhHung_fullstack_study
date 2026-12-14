package com.study.fullstack.auth.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.auth.exception.AuthProblemException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * Dịch vụ tải và xóa ảnh đại diện trên Cloudinary CDN.
 * Hỗ trợ Signed Upload (API Key + API Secret SHA-1) và Unsigned Upload Preset fallback.
 */
@Service
public class CloudinaryAvatarService {

    public static final long MAX_FILE_BYTES = 2L * 1024 * 1024;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/png",
            "image/jpeg",
            "image/jpg",
            "image/webp"
    );

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Value("${app.cloudinary.cloud-name:}")
    private String cloudName = "";

    @Value("${app.cloudinary.api-key:}")
    private String apiKey = "";

    @Value("${app.cloudinary.api-secret:}")
    private String apiSecret = "";

    @Value("${app.cloudinary.upload-preset:}")
    private String uploadPreset = "";

    @Value("${app.cloudinary.avatar-folder:fullstack-study/avatars}")
    private String avatarFolder = "fullstack-study/avatars";

    @Autowired
    public CloudinaryAvatarService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
    }

    public CloudinaryAvatarService(
            ObjectMapper objectMapper,
            String cloudName,
            String apiKey,
            String apiSecret,
            String uploadPreset,
            String avatarFolder
    ) {
        this(objectMapper);
        this.cloudName = cloudName != null ? cloudName : "";
        this.apiKey = apiKey != null ? apiKey : "";
        this.apiSecret = apiSecret != null ? apiSecret : "";
        this.uploadPreset = uploadPreset != null ? uploadPreset : "";
        this.avatarFolder = avatarFolder != null && !avatarFolder.isBlank()
                ? avatarFolder
                : "fullstack-study/avatars";
    }

    public CloudinaryUploadResult uploadAvatar(UUID userId, MultipartFile file) {
        validateFile(file);
        ensureConfigured();

        String folder = trimToDefault(avatarFolder, "fullstack-study/avatars");
        String timestamp = String.valueOf(Instant.now().getEpochSecond());
        String publicId = "avatar-" + userId + "-" + timestamp;

        Map<String, String> formFields = new LinkedHashMap<>();
        if (hasSignedCredentials()) {
            Map<String, String> signParams = new TreeMap<>();
            signParams.put("folder", folder);
            signParams.put("public_id", publicId);
            signParams.put("timestamp", timestamp);

            formFields.put("api_key", apiKey.trim());
            formFields.put("timestamp", timestamp);
            formFields.put("folder", folder);
            formFields.put("public_id", publicId);
            formFields.put("signature", computeSignature(signParams, apiSecret.trim()));
        } else {
            formFields.put("upload_preset", uploadPreset.trim());
            formFields.put("folder", folder);
        }

        try {
            String boundary = "----FullstackCloudinaryBoundary" + UUID.randomUUID().toString().replace("-", "");
            byte[] payload = buildMultipartBody(boundary, formFields, file);

            String endpoint = "https://api.cloudinary.com/v1_1/" + cloudName.trim() + "/image/upload";
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(20))
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(payload))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new AuthProblemException(
                        HttpStatus.BAD_GATEWAY,
                        "cloudinary-upload-failed",
                        "Tải ảnh lên Cloudinary thất bại",
                        "Cloudinary phản hồi HTTP " + response.statusCode() + ". Vui lòng kiểm tra khóa hoặc upload preset."
                );
            }

            JsonNode root = objectMapper.readTree(response.body());
            String secureUrl = root.path("secure_url").asText("");
            String returnedPublicId = root.path("public_id").asText(folder + "/" + publicId);
            if (secureUrl.isBlank()) {
                throw new AuthProblemException(
                        HttpStatus.BAD_GATEWAY,
                        "cloudinary-upload-invalid-response",
                        "Phản hồi Cloudinary không hợp lệ",
                        "Cloudinary không trả về secure_url cho ảnh đã tải lên."
                );
            }
            return new CloudinaryUploadResult(secureUrl, returnedPublicId);
        } catch (AuthProblemException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new AuthProblemException(
                    HttpStatus.BAD_GATEWAY,
                    "cloudinary-connection-error",
                    "Không thể kết nối Cloudinary",
                    "Quá trình tải ảnh lên Cloudinary bị gián đoạn. Vui lòng thử lại sau."
            );
        }
    }

    public void deleteAsset(String publicId) {
        if (publicId == null || publicId.isBlank() || !hasSignedCredentials() || cloudName == null || cloudName.isBlank()) {
            return;
        }
        try {
            String timestamp = String.valueOf(Instant.now().getEpochSecond());
            Map<String, String> signParams = new TreeMap<>();
            signParams.put("public_id", publicId.trim());
            signParams.put("timestamp", timestamp);

            Map<String, String> formFields = new LinkedHashMap<>();
            formFields.put("public_id", publicId.trim());
            formFields.put("timestamp", timestamp);
            formFields.put("api_key", apiKey.trim());
            formFields.put("signature", computeSignature(signParams, apiSecret.trim()));

            String boundary = "----FullstackCloudinaryDestroy" + UUID.randomUUID().toString().replace("-", "");
            byte[] payload = buildMultipartBody(boundary, formFields, null);
            String endpoint = "https://api.cloudinary.com/v1_1/" + cloudName.trim() + "/image/destroy";

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(payload))
                    .build();

            httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (Exception ignored) {
            // Best-effort cleanup so updating or removing profile avatar is never blocked
        }
    }

    public static String computeSignature(Map<String, String> sortedParams, String secret) {
        TreeMap<String, String> ordered = new TreeMap<>(sortedParams);
        StringBuilder toSign = new StringBuilder();
        for (Map.Entry<String, String> entry : ordered.entrySet()) {
            if (entry.getValue() == null || entry.getValue().isEmpty()) {
                continue;
            }
            if (!toSign.isEmpty()) {
                toSign.append('&');
            }
            toSign.append(entry.getKey()).append('=').append(entry.getValue());
        }
        toSign.append(secret);

        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(toSign.toString().getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-1 algorithm unavailable", ex);
        }
    }

    private void validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "empty-avatar-file",
                    "Chưa chọn tệp ảnh",
                    "Vui lòng chọn tệp ảnh PNG, JPG hoặc WebP để tải lên."
            );
        }
        if (file.getSize() > MAX_FILE_BYTES) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "avatar-file-too-large",
                    "Kích thước ảnh vượt giới hạn",
                    "Ảnh đại diện tải lên Cloudinary không được vượt quá 2MB."
            );
        }
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase(Locale.ROOT) : "";
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new AuthProblemException(
                    HttpStatus.BAD_REQUEST,
                    "unsupported-avatar-type",
                    "Định dạng ảnh không hỗ trợ",
                    "Chỉ hỗ trợ tệp ảnh PNG, JPG hoặc WebP."
            );
        }
    }

    private void ensureConfigured() {
        boolean hasCloud = cloudName != null && !cloudName.isBlank();
        boolean hasAuth = hasSignedCredentials() || (uploadPreset != null && !uploadPreset.isBlank());
        if (!hasCloud || !hasAuth) {
            throw new AuthProblemException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "cloudinary-not-configured",
                    "Cloudinary chưa được cấu hình",
                    "Vui lòng điền CLOUDINARY_CLOUD_NAME và CLOUDINARY_API_KEY/CLOUDINARY_API_SECRET (hoặc CLOUDINARY_UPLOAD_PRESET) trong .env."
            );
        }
    }

    private boolean hasSignedCredentials() {
        return apiKey != null && !apiKey.isBlank() && apiSecret != null && !apiSecret.isBlank();
    }

    private static String trimToDefault(String val, String fallback) {
        if (val == null || val.isBlank()) {
            return fallback;
        }
        return val.trim();
    }

    private static byte[] buildMultipartBody(
            String boundary,
            Map<String, String> fields,
            MultipartFile file
    ) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        for (Map.Entry<String, String> entry : fields.entrySet()) {
            out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
            out.write(("Content-Disposition: form-data; name=\"" + entry.getKey() + "\"\r\n\r\n")
                    .getBytes(StandardCharsets.UTF_8));
            out.write((entry.getValue() + "\r\n").getBytes(StandardCharsets.UTF_8));
        }

        if (file != null) {
            String fileName = file.getOriginalFilename() != null && !file.getOriginalFilename().isBlank()
                    ? file.getOriginalFilename().replace("\"", "")
                    : "avatar.png";
            String contentType = file.getContentType() != null ? file.getContentType() : "application/octet-stream";

            out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
            out.write(("Content-Disposition: form-data; name=\"file\"; filename=\"" + fileName + "\"\r\n")
                    .getBytes(StandardCharsets.UTF_8));
            out.write(("Content-Type: " + contentType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            out.write(file.getBytes());
            out.write("\r\n".getBytes(StandardCharsets.UTF_8));
        }

        out.write(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return out.toByteArray();
    }

    public record CloudinaryUploadResult(String secureUrl, String publicId) {
    }
}
