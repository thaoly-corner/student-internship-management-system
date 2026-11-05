package com.sims.student;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/**
 * The Student's own profile (SRS section 3, Student profile; FR-05). Keyed by the user id; full name and
 * university email are on app_user (PA-16, PA-21).
 */
@Entity
@Table(name = "student_profile")
public class StudentProfile {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "student_code", nullable = false, length = 20)
    private String studentCode;

    @Column(name = "class_name", nullable = false, length = 50)
    private String className;

    @Column(nullable = false, length = 150)
    private String major;

    @Column(length = 20)
    private String phone;

    private String skills;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected StudentProfile() {
    }

    public StudentProfile(Long userId, String studentCode, String className, String major, String phone, String skills) {
        this.userId = userId;
        update(studentCode, className, major, phone, skills);
    }

    void update(String studentCode, String className, String major, String phone, String skills) {
        this.studentCode = studentCode;
        this.className = className;
        this.major = major;
        this.phone = phone;
        this.skills = skills;
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public Long getUserId() {
        return userId;
    }

    public String getStudentCode() {
        return studentCode;
    }

    public String getClassName() {
        return className;
    }

    public String getMajor() {
        return major;
    }

    public String getPhone() {
        return phone;
    }

    public String getSkills() {
        return skills;
    }

    public long getVersion() {
        return version;
    }
}
