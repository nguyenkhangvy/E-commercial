package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.util.ArrayList;
import java.util.List;

/** One option group of a product, e.g. name="Màu sắc", values=["Đen","Bạc"]. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ProductOptionResponse {
    Long optionId;
    String name;
    List<String> values = new ArrayList<>();
}
