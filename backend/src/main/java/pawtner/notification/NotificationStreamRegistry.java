package pawtner.notification;

import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.BooleanSupplier;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Component
public class NotificationStreamRegistry {
    private final ConcurrentHashMap<UUID, CopyOnWriteArrayList<Client>> streams = new ConcurrentHashMap<>();

    SseEmitter open(UUID userId, BooleanSupplier valid) {
        var emitter = new SseEmitter(0L);
        var client = new Client(emitter, valid);
        emitter.onCompletion(() -> remove(userId, client));
        emitter.onTimeout(() -> remove(userId, client));
        emitter.onError(error -> remove(userId, client));
        streams.compute(userId, (id, clients) -> {
            var active = clients == null ? new CopyOnWriteArrayList<Client>() : clients;
            active.add(client);
            return active;
        });
        send(userId, client, SseEmitter.event().comment("connected"));
        return emitter;
    }

    private void remove(UUID userId, Client client) {
        streams.computeIfPresent(userId, (id, clients) -> {
            clients.remove(client);
            return clients.isEmpty() ? null : clients;
        });
    }

    void publish(UUID userId, NotificationRepository.Item item) {
        var clients = streams.get(userId);
        if (clients != null) clients.forEach(client ->
                send(userId, client, SseEmitter.event().name("notification").data(item, MediaType.APPLICATION_JSON)));
    }

    void publishShopReviewQueueChange(UUID userId) {
        var clients = streams.get(userId);
        if (clients != null) clients.forEach(client ->
                send(userId, client, SseEmitter.event().name("shop-review-queue").data("changed")));
    }

    @Scheduled(fixedRate = 25_000)
    void heartbeat() {
        streams.forEach((user, clients) -> clients.forEach(client ->
                send(user, client, SseEmitter.event().comment("heartbeat"))));
    }

    private void send(UUID userId, Client client, SseEmitter.SseEventBuilder event) {
        if (!client.valid().getAsBoolean()) {
            remove(userId, client);
            client.emitter().complete();
            return;
        }
        try {
            client.emitter().send(event);
        } catch (IOException | IllegalStateException exception) {
            remove(userId, client);
        }
    }

    private record Client(SseEmitter emitter, BooleanSupplier valid) {}
}

@Configuration(proxyBeanMethods = false)
@EnableScheduling
class NotificationSchedulingConfiguration {}
