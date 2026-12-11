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
    implementation(libs.spring.boot.starter.web)
    implementation(libs.spring.boot.starter.data.jpa)
    implementation(libs.spring.boot.starter.security)
    implementation(libs.spring.boot.starter.oauth2.resource.server)
    implementation(libs.spring.boot.starter.oauth2.client)
    implementation(libs.spring.boot.starter.websocket)
    implementation(libs.spring.boot.starter.actuator)
    runtimeOnly(libs.postgresql)
    runtimeOnly(libs.h2)
    testImplementation(libs.spring.boot.starter.test)
    testImplementation("org.springframework.security:spring-security-test")
}

tasks.named<org.springframework.boot.gradle.tasks.run.BootRun>("bootRun") {
    workingDir = projectDir
}

val aggregatedServiceNames = setOf(
    "auth-service",
    "content-service",
    "sandbox-service",
    "progress-service",
    "media-service"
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
