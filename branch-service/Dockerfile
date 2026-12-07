FROM eclipse-temurin:21-jdk AS build
<<<<<<< HEAD
WORKDIR /workspace
COPY . ./
RUN chmod +x branch-service/gradlew \
    && cd branch-service \
=======
WORKDIR /workspace/branch-service

COPY . ./

COPY common-service/ /workspace/common-service/
RUN chmod +x gradlew \
>>>>>>> feaa1e8 (some more improvement in code)
    && ./gradlew --no-daemon clean bootJar -x test \
    && JAR="$(find build/libs -maxdepth 1 -type f -name '*.jar' ! -name '*-plain.jar' | head -n 1)" \
    && test -n "$JAR" \
    && cp "$JAR" /tmp/app.jar

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /tmp/app.jar /app/app.jar
EXPOSE 8081
ENTRYPOINT ["sh", "-c", "java -Dserver.port=${PORT:-8081} -jar /app/app.jar"]
