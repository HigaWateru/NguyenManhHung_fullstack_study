# Stage 1: Build Spring Boot service JAR with Gradle
FROM gradle:8.14.3-jdk21-alpine AS builder
ARG SERVICE_NAME=gateway-service
WORKDIR /workspace

COPY . .

RUN gradle :${SERVICE_NAME}:bootJar --no-daemon -x test

# Stage 2: Minimal JRE runtime image
FROM eclipse-temurin:21-jre-alpine
ARG SERVICE_NAME=gateway-service
WORKDIR /app

RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder /workspace/${SERVICE_NAME}/build/libs/*.jar /app/app.jar
RUN chown -R appuser:appgroup /app

USER appuser

HEALTHCHECK --interval=20s --timeout=5s --start-period=35s --retries=3 \
  CMD wget -qO- "http://localhost:${SERVER_PORT:-8080}/actuator/health" >/dev/null || exit 1

ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
