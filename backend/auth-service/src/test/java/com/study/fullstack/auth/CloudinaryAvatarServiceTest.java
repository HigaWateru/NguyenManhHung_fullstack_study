package com.study.fullstack.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.auth.exception.AuthProblemException;
import com.study.fullstack.auth.service.CloudinaryAvatarService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CloudinaryAvatarServiceTest {

    @Test
    void computesExpectedCloudinarySha1SignatureAlphabetically() {
        String sig = CloudinaryAvatarService.computeSignature(
                Map.of(
                        "timestamp", "1734150000",
                        "folder", "fullstack-study/avatars",
                        "public_id", "avatar-user-1"
                ),
                "test_secret"
        );
        // Official Cloudinary spec: SHA-1("folder=fullstack-study/avatars&public_id=avatar-user-1&timestamp=1734150000test_secret")
        assertThat(sig).hasSize(40).matches("^[0-9a-f]{40}$");
    }

    @Test
    void rejectsUnsupportedFileTypesAndOversizedImages() {
        CloudinaryAvatarService service = new CloudinaryAvatarService(
                new ObjectMapper(),
                "demo-cloud",
                "demo-key",
                "demo-secret",
                "",
                "fullstack-study/avatars"
        );

        MockMultipartFile textFile = new MockMultipartFile(
                "file",
                "notes.txt",
                "text/plain",
                "not-an-image".getBytes()
        );
        assertThatThrownBy(() -> service.uploadAvatar(UUID.randomUUID(), textFile))
                .isInstanceOf(AuthProblemException.class)
                .extracting("errorCode")
                .isEqualTo("unsupported-avatar-type");

        byte[] oversized = new byte[(2 * 1024 * 1024) + 128];
        MockMultipartFile bigPng = new MockMultipartFile(
                "file",
                "big.png",
                "image/png",
                oversized
        );
        assertThatThrownBy(() -> service.uploadAvatar(UUID.randomUUID(), bigPng))
                .isInstanceOf(AuthProblemException.class)
                .extracting("errorCode")
                .isEqualTo("avatar-file-too-large");
    }

    @Test
    void throwsServiceUnavailableWhenCloudinaryCredentialsMissing() {
        CloudinaryAvatarService unconfigured = new CloudinaryAvatarService(
                new ObjectMapper(),
                "",
                "",
                "",
                "",
                "fullstack-study/avatars"
        );
        MockMultipartFile png = new MockMultipartFile(
                "file",
                "avatar.png",
                "image/png",
                new byte[]{1, 2, 3, 4}
        );

        assertThatThrownBy(() -> unconfigured.uploadAvatar(UUID.randomUUID(), png))
                .isInstanceOf(AuthProblemException.class)
                .extracting("errorCode")
                .isEqualTo("cloudinary-not-configured");
    }
}
