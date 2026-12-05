package lk.lankacare.medichannel.websocket;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.lang.reflect.Type;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import lk.lankacare.medichannel.support.IntegrationTestBase;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class WebSocketConnectIT extends IntegrationTestBase {

    @LocalServerPort
    private int port;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Test
    void guestCanConnectAndSubscribeToAvailabilityTopic() throws Exception {
        WebSocketStompClient stompClient = createStompClient();
        CompletableFuture<StompHeaders> connectedHeaders = new CompletableFuture<>();
        CompletableFuture<Throwable> errorFuture = new CompletableFuture<>();
        StompSession session = null;

        try {
            session = connect(stompClient, new StompHeaders(), connectedHeaders, errorFuture);

            StompHeaders headers = connectedHeaders.get(5, TimeUnit.SECONDS);
            assertThat(session.isConnected()).isTrue();
            assertThat(headers.getFirst("version")).isNotBlank();

            StompSession.Subscription sub = session.subscribe("/topic/sessions/1/availability", noopFrameHandler());
            assertThat(sub).isNotNull();
            assertThat(errorFuture).isNotDone();
        } finally {
            closeQuietly(session, stompClient);
        }
    }

    @Test
    void guestSubscribingToQueueTopicReceivesErrorFrame() throws Exception {
        WebSocketStompClient stompClient = createStompClient();
        CompletableFuture<StompHeaders> connectedHeaders = new CompletableFuture<>();
        CompletableFuture<Throwable> errorFuture = new CompletableFuture<>();
        StompSession session = null;

        try {
            session = connect(stompClient, new StompHeaders(), connectedHeaders, errorFuture);
            connectedHeaders.get(5, TimeUnit.SECONDS);

            session.subscribe("/topic/sessions/1/queue", noopFrameHandler());

            Throwable error = errorFuture.get(5, TimeUnit.SECONDS);
            assertThat(error).isNotNull();
        } finally {
            closeQuietly(session, stompClient);
        }
    }

    @Test
    void invalidTicketOnConnectIsRejected() {
        WebSocketStompClient stompClient = createStompClient();
        CompletableFuture<StompHeaders> connectedHeaders = new CompletableFuture<>();
        CompletableFuture<Throwable> errorFuture = new CompletableFuture<>();
        StompHeaders connectHeaders = new StompHeaders();
        connectHeaders.add("Authorization", "Bearer not-a-valid-ws-ticket");

        try {
            assertThatThrownBy(() -> connect(stompClient, connectHeaders, connectedHeaders, errorFuture))
                    .isInstanceOf(Exception.class);
        } finally {
            stompClient.stop();
        }
    }

    private WebSocketStompClient createStompClient() {
        WebSocketStompClient stompClient = new WebSocketStompClient(new StandardWebSocketClient());
        stompClient.setMessageConverter(new MappingJackson2MessageConverter());
        return stompClient;
    }

    private StompSession connect(WebSocketStompClient stompClient,
                                 StompHeaders connectHeaders,
                                 CompletableFuture<StompHeaders> connectedHeaders,
                                 CompletableFuture<Throwable> errorFuture) throws Exception {
        WebSocketHttpHeaders handshakeHeaders = new WebSocketHttpHeaders();
        handshakeHeaders.setOrigin(frontendUrl);

        String url = "ws://localhost:" + port + "/ws";
        return stompClient.connectAsync(url, handshakeHeaders, connectHeaders, new StompSessionHandlerAdapter() {
            @Override
            public void afterConnected(StompSession stompSession, StompHeaders headers) {
                connectedHeaders.complete(headers);
            }

            @Override
            public void handleException(StompSession stompSession, StompCommand command,
                                        StompHeaders headers, byte[] payload, Throwable exception) {
                errorFuture.complete(exception);
            }

            @Override
            public void handleTransportError(StompSession stompSession, Throwable exception) {
                connectedHeaders.completeExceptionally(exception);
                errorFuture.complete(exception);
            }
        }).get(5, TimeUnit.SECONDS);
    }

    private static StompFrameHandler noopFrameHandler() {
        return new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return byte[].class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                // No-op: test verifies whether subscription itself is accepted or rejected.
            }
        };
    }

    private static void closeQuietly(StompSession session, WebSocketStompClient stompClient) {
        if (session != null && session.isConnected()) {
            session.disconnect();
        }
        stompClient.stop();
    }
}
