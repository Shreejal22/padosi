package com.padosi.repository;

import com.padosi.model.PollParticipant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PollParticipantRepository extends JpaRepository<PollParticipant, Long> {

    @Query("""
            SELECT pp
            FROM PollParticipant pp
            JOIN FETCH pp.user
            WHERE pp.poll.id = :pollId AND pp.user.id = :userId
            """)
    Optional<PollParticipant> findByPollIdAndUserId(@Param("pollId") Long pollId, @Param("userId") Long userId);
}
