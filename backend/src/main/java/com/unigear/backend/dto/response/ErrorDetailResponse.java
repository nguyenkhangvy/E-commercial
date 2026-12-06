package com.unigear.backend.dto.response;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.experimental.FieldDefaults;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@JsonPropertyOrder({"error", "details"})
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ErrorDetailResponse {
    String error;
    List<String> details;
}
