package com.padosi.repository;

import com.padosi.model.PollNote;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PollNoteRepository extends JpaRepository<PollNote, Long> {

    @Query("""
            SELECT pn
            FROM PollNote pn
            JOIN FETCH pn.user
            WHERE pn.poll.id = :pollId
            ORDER BY pn.createdAt ASC, pn.id ASC
            """)
    List<PollNote> findByPollId(@Param("pollId") Long pollId);

    @Query("""
            SELECT pn
            FROM PollNote pn
            JOIN FETCH pn.user
            WHERE pn.poll.id IN :pollIds
            ORDER BY pn.createdAt ASC, pn.id ASC
            """)
    List<PollNote> findByPollIdIn(@Param("pollIds") Collection<Long> pollIds);
}
