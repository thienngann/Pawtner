FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src src
RUN mvn -B -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/target/pawtner-backend-*.jar app.jar
# Listen on every interface; application.properties defaults to loopback for local development.
ENV SERVER_ADDRESS=::
# Uploaded videos are written to /app/uploads: mount a persistent volume there.
CMD ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
