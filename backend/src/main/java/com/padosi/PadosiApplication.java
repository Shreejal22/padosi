package com.padosi;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class PadosiApplication {

    public static void main(String[] args) {
        SpringApplication.run(PadosiApplication.class, args);
    }
}
