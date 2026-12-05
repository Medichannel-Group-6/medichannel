package lk.lankacare.medichannel.websocket;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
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
    void stompClientConnectsAndReceivesConnectedFrame() throws Exception {
        WebSocketStompClient stompClient = new WebSocketStompClient(new StandardWebSocketClient());
        stompClient.setMessageConverter(new MappingJackson2MessageConverter());

        CompletableFuture<StompHeaders> connectedHeaders = new CompletableFuture<>();
        StompSession session = null;

        try {
            WebSocketHttpHeaders handshakeHeaders = new WebSocketHttpHeaders();
            handshakeHeaders.setOrigin(frontendUrl);

            String url = "ws://localhost:" + port + "/ws";
            session = stompClient.connectAsync(url, handshakeHeaders, new StompSessionHandlerAdapter() {
                @Override
                public void afterConnected(StompSession stompSession, StompHeaders headers) {
                    connectedHeaders.complete(headers);
                }

                @Override
                public void handleTransportError(StompSession stompSession, Throwable exception) {
                    connectedHeaders.completeExceptionally(exception);
                }
            }).get(5, TimeUnit.SECONDS);

            StompHeaders headers = connectedHeaders.get(5, TimeUnit.SECONDS);
            assertThat(session.isConnected()).isTrue();
            assertThat(headers).isNotNull();
            assertThat(headers.getFirst("version")).isNotBlank();
        } finally {
            if (session != null && session.isConnected()) {
                session.disconnect();
            }
            stompClient.stop();
        }
    }
}
