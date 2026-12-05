package pawtner.notification;

import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Component
public class NotificationStreamRegistry {
    private final ConcurrentHashMap<UUID, CopyOnWriteArrayList<SseEmitter>> streams = new ConcurrentHashMap<>();

    SseEmitter open(UUID userId) {
        var emitter = new SseEmitter(0L);
        emitter.onCompletion(() -> remove(userId, emitter));
        emitter.onTimeout(() -> remove(userId, emitter));
        emitter.onError(error -> remove(userId, emitter));
        streams.compute(userId, (id, clients) -> {
            var active = clients == null ? new CopyOnWriteArrayList<SseEmitter>() : clients;
            active.add(emitter);
            return active;
        });
        send(userId, emitter, SseEmitter.event().comment("connected"));
        return emitter;
    }

    private void remove(UUID userId, SseEmitter emitter) {
        streams.computeIfPresent(userId, (id, clients) -> {
            clients.remove(emitter);
            return clients.isEmpty() ? null : clients;
        });
    }

    void publish(UUID userId, NotificationRepository.Item item) {
        var clients = streams.get(userId);
        if (clients != null) clients.forEach(emitter ->
                send(userId, emitter, SseEmitter.event().name("notification").data(item, MediaType.APPLICATION_JSON)));
    }

    @Scheduled(fixedRate = 25_000)
    void heartbeat() {
        streams.forEach((user, clients) -> clients.forEach(emitter ->
                send(user, emitter, SseEmitter.event().comment("heartbeat"))));
    }

    private void send(UUID userId, SseEmitter emitter, SseEmitter.SseEventBuilder event) {
        try {
            emitter.send(event);
        } catch (IOException | IllegalStateException exception) {
            remove(userId, emitter);
        }
    }
}

@Configuration(proxyBeanMethods = false)
@EnableScheduling
class NotificationSchedulingConfiguration {}
