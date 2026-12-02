package com.centinela360.kafka.producer;

import com.centinela360.controller.dto.ReportResponse;
import com.centinela360.kafka.EventEnvelope;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class ReportEventProducer {

    private final KafkaTemplate<String, Object> kafkaTemplate;

    public void publishReportCreated(ReportResponse report) {
        EventEnvelope<ReportResponse> event = EventEnvelope.of(
                "reports.created",
                "report-service",
                report.id(),
                report
        );
        try {
            kafkaTemplate.send("reports.created", report.id().toString(), event)
                    .whenComplete((res, ex) -> {
                        if (ex != null) {
                            log.error("Error publicando evento reports.created para {}", report.id(), ex);
                        }
                    });
        } catch (Exception ex) {
            log.error("No se pudo enviar evento reports.created a Kafka para {}", report.id(), ex);
        }
    }
}