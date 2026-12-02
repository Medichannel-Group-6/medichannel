# Built by Render in the cloud; Docker does not need to be installed locally.
# Render runs this file from backend/ (rootDir in render.yaml) on every deploy.

# ---- Stage 1: build the jar ----
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build

# Dependencies first, so this layer is cached until pom.xml changes.
COPY pom.xml .
RUN mvn -B -q dependency:go-offline

COPY src ./src
RUN mvn -B -DskipTests package

# ---- Stage 2: run it ----
FROM eclipse-temurin:21-jre
WORKDIR /app

# Run as an unprivileged user, not root.
RUN groupadd --system app && useradd --system --gid app --no-create-home app
COPY --from=build /build/target/medichannel.jar /app/medichannel.jar
USER app

# Render's free plan has 512 MB and 0.1 CPU: cap the heap at 75% of the container, use the
# single-threaded collector, and skip the slow JIT tier so start-up finishes sooner.
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Duser.timezone=Asia/Colombo"

# server.port reads ${PORT:8080}; Render sets PORT itself.
EXPOSE 8080

# exec makes Java the main process, so Render's stop signal reaches it (graceful shutdown).
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -Dspring.profiles.active=prod -jar /app/medichannel.jar"]
