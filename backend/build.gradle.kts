plugins {
    java
    alias(libs.plugins.spring.boot)
    alias(libs.plugins.spring.dependency.management)
}

allprojects {
    apply(plugin = "java")
    apply(plugin = "io.spring.dependency-management")

    group = "com.study.fullstack"
    version = "0.1.0-SNAPSHOT"

    repositories {
        mavenCentral()
    }

    java {
        toolchain {
            languageVersion = JavaLanguageVersion.of(21)
        }
    }

    the<io.spring.gradle.dependencymanagement.dsl.DependencyManagementExtension>().apply {
        imports {
            mavenBom(org.springframework.boot.gradle.plugin.SpringBootPlugin.BOM_COORDINATES)
            mavenBom("org.springframework.cloud:spring-cloud-dependencies:2023.0.3")
        }
    }

    tasks.withType<JavaCompile> {
        options.encoding = "UTF-8"
        options.compilerArgs.add("-parameters")
    }

    tasks.withType<Test> {
        useJUnitPlatform()
    }
}

springBoot {
    mainClass.set("com.study.fullstack.FullstackBackendApplication")
}

dependencies {
    implementation(project(":common-lib"))
    implementation(project(":auth-service"))
    implementation(project(":content-service"))
    implementation(project(":sandbox-service"))
    implementation(project(":progress-service"))
    implementation(project(":media-service"))
    implementation(project(":interview-service"))
    implementation(libs.spring.boot.starter.web)
    implementation(libs.spring.boot.starter.data.jpa)
    implementation(libs.spring.boot.starter.data.redis)
    implementation(libs.spring.boot.starter.security)
    implementation(libs.spring.boot.starter.oauth2.resource.server)
    implementation(libs.spring.boot.starter.oauth2.client)
    implementation(libs.spring.boot.starter.websocket)
    implementation(libs.spring.boot.starter.actuator)
    implementation(libs.micrometer.registry.prometheus)
    runtimeOnly(libs.postgresql)
    runtimeOnly(libs.h2)
    testImplementation(libs.spring.boot.starter.test)
    testImplementation("org.springframework.security:spring-security-test")
}

tasks.named<org.springframework.boot.gradle.tasks.run.BootRun>("bootRun") {
    workingDir = projectDir
}

val runtimeEnvKeys = setOf(
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GITHUB_CLIENT_ID",
    "GITHUB_CLIENT_SECRET",
    "AUTH_COOKIE_SECURE",
    "AUTH_FRONTEND_CALLBACK_URL",
    "JWT_ISSUER",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "CLOUDINARY_UPLOAD_PRESET",
    "CLOUDINARY_AVATAR_FOLDER",
    "JUDGE0_BASE_URL",
    "JUDGE0_AUTH_TOKEN",
    "DEVOPS_PTY_ENABLED",
    "DEVOPS_PTY_RUNTIME",
    "DEVOPS_PTY_IMAGE",
    "DEVOPS_PTY_CPUS",
    "DEVOPS_PTY_MEMORY_MB",
    "DEVOPS_PTY_IDLE_TIMEOUT_MINUTES",
    "REDIS_HOST",
    "REDIS_PORT",
    "AUTH_RATE_LIMIT_REDIS_ENABLED",
    "KB_GITHUB_WEBHOOK_SECRET",
    "AI_PROVIDER",
    "GEMINI_API_KEY",
    "GEMINI_CHAT_MODEL",
    "GEMINI_EMBEDDING_MODEL",
    "WHISPER_STT_BASE_URL",
    "WHISPER_STT_MODEL",
    "PIPER_TTS_BASE_URL",
    "PIPER_TTS_VOICE_VI",
    "PIPER_TTS_VOICE_EN",
    "OPENAI_API_KEY",
    "OPENAI_CHAT_MODEL",
    "OPENAI_EMBEDDING_MODEL",
    "AI_MAX_TOKENS_PER_SESSION",
    "AI_MAX_TOOL_STEPS"
)

allprojects {
    tasks.withType<org.springframework.boot.gradle.tasks.run.BootRun>().configureEach {
        val envFile = rootProject.file("../.env")
        if (envFile.exists()) {
            envFile.readLines(Charsets.UTF_8).forEach { rawLine ->
                val line = rawLine.trim()
                if (line.isEmpty() || line.startsWith("#") || !line.contains("=")) {
                    return@forEach
                }
                val parts = line.split("=", limit = 2)
                val key = parts[0].trim()
                var value = parts[1].trim()
                if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
                    if (value.length >= 2) {
                        value = value.substring(1, value.length - 1).trim()
                    }
                }
                val isPlaceholder = value.startsWith("your-") || value.startsWith("placeholder") || value.startsWith("replace-with")
                if (runtimeEnvKeys.contains(key) && value.isNotEmpty() && !isPlaceholder && !environment.containsKey(key) && System.getenv(key).isNullOrBlank()) {
                    environment(key, value)
                }
            }
        }
    }
}

val aggregatedServiceNames = setOf(
    "auth-service",
    "content-service",
    "sandbox-service",
    "progress-service",
    "media-service",
    "interview-service"
)

subprojects {
    if (name in aggregatedServiceNames) {
        tasks.matching { it.name == "jar" }.configureEach {
            if (this is Jar) {
                exclude("application.yml", "application-*.yml")
            }
        }
    }
}

// Keep `gradlew bootRun` executing only the unified root :bootRun on :8080,
// unless a user explicitly invokes a qualified subproject task (e.g. `:auth-service:bootRun`).
val startTaskRequests = gradle.startParameter.taskNames
val hasExplicitQualifiedBootRun = startTaskRequests.any { it.contains(":") && it.endsWith("bootRun") }
if (!hasExplicitQualifiedBootRun && startTaskRequests.any { it == "bootRun" || it == ":bootRun" }) {
    gradle.taskGraph.whenReady {
        allTasks.forEach { task ->
            if (task.name == "bootRun" && task.project != rootProject) {
                task.enabled = false
            }
        }
    }
}
