package com.padosi.repository;

import com.padosi.model.CartItem;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CartItemRepository extends JpaRepository<CartItem, Long> {

    @Query("""
            SELECT ci
            FROM CartItem ci
            JOIN FETCH ci.participant p
            WHERE p.poll.id = :pollId
            ORDER BY ci.createdAt ASC, ci.id ASC
            """)
    List<CartItem> findByPollId(@Param("pollId") Long pollId);

    @Query("""
            SELECT ci
            FROM CartItem ci
            JOIN FETCH ci.participant p
            WHERE p.poll.id IN :pollIds
            ORDER BY ci.createdAt ASC, ci.id ASC
            """)
    List<CartItem> findByPollIdIn(@Param("pollIds") Collection<Long> pollIds);

    @Query("""
            SELECT ci
            FROM CartItem ci
            JOIN FETCH ci.participant p
            JOIN FETCH p.user
            JOIN FETCH p.poll
            WHERE ci.id = :itemId
            """)
    Optional<CartItem> findDetailedById(@Param("itemId") Long itemId);
}
