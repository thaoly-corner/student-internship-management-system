package com.sims.common.error;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/** Maps every failure to the Vietnamese ProblemDetail contract (FR-66, NFR-02). */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger LOG = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    private final ProblemFactory problems;

    public GlobalExceptionHandler(ProblemFactory problems) {
        this.problems = problems;
    }

    @ExceptionHandler(ApiException.class)
    ProblemDetail handleApi(ApiException ex) {
        return problems.problem(ex.status(), ex.code(), List.of(), ex.args());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail handleValidation(MethodArgumentNotValidException ex) {
        List<ProblemFactory.FieldError> fieldErrors = ex.getBindingResult().getFieldErrors().stream()
                .map(error -> problems.fieldError(error.getField(), error.getDefaultMessage()))
                .toList();
        return problems.problem(HttpStatus.UNPROCESSABLE_ENTITY, "VALIDATION", fieldErrors);
    }

    @ExceptionHandler(FieldRuleException.class)
    ProblemDetail handleFieldRule(FieldRuleException ex) {
        List<ProblemFactory.FieldError> fieldErrors = ex.violations().stream()
                .map(violation -> problems.fieldError(violation.field(), violation.code()))
                .toList();
        return problems.problem(HttpStatus.UNPROCESSABLE_ENTITY, "VALIDATION", fieldErrors);
    }

    /** Someone else changed the record first (ARCHITECTURE.md 3.4). The user reloads and decides again. */
    @ExceptionHandler(OptimisticLockingFailureException.class)
    ProblemDetail handleStale(OptimisticLockingFailureException ex) {
        return problems.problem(HttpStatus.CONFLICT, "STALE_STATE");
    }

    /** FR-44 / NFR-05: the servlet's own 10 MB part limit answers like the validator, on the file field. */
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ProblemDetail handleTooLarge(MaxUploadSizeExceededException ex) {
        return problems.problem(HttpStatus.UNPROCESSABLE_ENTITY, "VALIDATION",
                List.of(problems.fieldError("file", "FILE_TOO_LARGE")));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class,
            MultipartException.class, HttpMediaTypeNotSupportedException.class})
    ProblemDetail handleUnreadable(Exception ex) {
        return problems.problem(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST");
    }

    @ExceptionHandler(NoResourceFoundException.class)
    ProblemDetail handleNotFound(NoResourceFoundException ex) {
        return problems.problem(HttpStatus.NOT_FOUND, "NOT_FOUND");
    }

    @ExceptionHandler(Exception.class)
    ProblemDetail handleUnexpected(Exception ex) {
        LOG.error("Unhandled error", ex);
        return problems.problem(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL");
    }
}
