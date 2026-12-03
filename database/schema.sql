-- CreateTable
CREATE TABLE `asset_retirements` (
    `retirement_id` INTEGER NOT NULL AUTO_INCREMENT,
    `asset_id` INTEGER NOT NULL,
    `requested_by_id` INTEGER NOT NULL,
    `requested_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `reason` TEXT NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'DENIED', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    `pathway` ENUM('DONATE', 'RECYCLE', 'RETURN_TO_FUNDER', 'SELL', 'OTHER') NULL,
    `previous_status` ENUM('AVAILABLE', 'ON_LOAN', 'MAINTENANCE', 'PENDING_RETIREMENT', 'RETIRED', 'MISSING') NULL,
    `decided_by_id` INTEGER NULL,
    `decided_at` DATETIME(0) NULL,
    `decision_remarks` TEXT NULL,
    `completed_by_id` INTEGER NULL,
    `completed_at` DATETIME(0) NULL,
    `disposition_reference` VARCHAR(255) NULL,
    `assessment_inspection_id` INTEGER NULL,

    INDEX `asset_retirements_asset_id_idx`(`asset_id`),
    INDEX `asset_retirements_requested_by_id_idx`(`requested_by_id`),
    INDEX `asset_retirements_decided_by_id_idx`(`decided_by_id`),
    INDEX `asset_retirements_completed_by_id_idx`(`completed_by_id`),
    INDEX `asset_retirements_assessment_inspection_id_idx`(`assessment_inspection_id`),
    PRIMARY KEY (`retirement_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `asset_maintenance` (
    `maintenance_id` INTEGER NOT NULL AUTO_INCREMENT,
    `asset_id` INTEGER NOT NULL,
    `reported_by_id` INTEGER NOT NULL,
    `issue_description` TEXT NOT NULL,
    `status` ENUM('PENDING_RECEIPT', 'INSPECTING', 'REPAIRING', 'EXTERNAL_SERVICE', 'RESOLVED', 'BEYOND_REPAIR', 'CANCELLED') NOT NULL DEFAULT 'PENDING_RECEIPT',
    `reported_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `type` ENUM('BORROWER_REPORT', 'TSG_MAINTENANCE', 'RETURN_DAMAGE') NOT NULL DEFAULT 'BORROWER_REPORT',
    `issue_type_id` INTEGER NULL,
    `warranty_override_reason` TEXT NULL,
    `received_by_id` INTEGER NULL,
    `received_at` DATETIME(0) NULL,
    `provider` VARCHAR(255) NULL,
    `completed_by_id` INTEGER NULL,
    `completed_at` DATETIME(0) NULL,
    `resolution_remarks` TEXT NULL,
    `trigger_inspection_id` INTEGER NULL,
    `completion_inspection_id` INTEGER NULL,

    INDEX `asset_maintenance_asset_id_idx`(`asset_id`),
    INDEX `asset_maintenance_reported_by_id_idx`(`reported_by_id`),
    INDEX `asset_maintenance_asset_id_status_idx`(`asset_id`, `status`),
    INDEX `asset_maintenance_issue_type_id_idx`(`issue_type_id`),
    INDEX `asset_maintenance_received_by_id_idx`(`received_by_id`),
    INDEX `asset_maintenance_completed_by_id_idx`(`completed_by_id`),
    INDEX `asset_maintenance_trigger_inspection_id_idx`(`trigger_inspection_id`),
    INDEX `asset_maintenance_completion_inspection_id_idx`(`completion_inspection_id`),
    PRIMARY KEY (`maintenance_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assets` (
    `asset_id` INTEGER NOT NULL AUTO_INCREMENT,
    `asset_tag` VARCHAR(50) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `serial_number` VARCHAR(255) NULL,
    `manufacturer` VARCHAR(255) NULL,
    `category` VARCHAR(30) NOT NULL,
    `procurement_date` DATE NULL,
    `warranty_expiry` DATE NULL,
    `image_url` LONGTEXT NULL,
    `status` ENUM('AVAILABLE', 'ON_LOAN', 'MAINTENANCE', 'PENDING_RETIREMENT', 'RETIRED', 'MISSING') NOT NULL DEFAULT 'AVAILABLE',
    `center_id` INTEGER NOT NULL,
    `home_room` VARCHAR(100) NULL,
    `project_id` INTEGER NULL,
    `funding_source_id` INTEGER NULL,
    `acquisition_value` DECIMAL(10, 2) NULL,
    `accessories` VARCHAR(500) NULL,
    `its_property_tag` VARCHAR(100) NULL,
    `tsg_tag` VARCHAR(100) NULL,

    UNIQUE INDEX `assets_asset_tag_key`(`asset_tag`),
    INDEX `assets_status_idx`(`status`),
    INDEX `assets_category_idx`(`category`),
    INDEX `assets_center_id_idx`(`center_id`),
    INDEX `assets_project_id_idx`(`project_id`),
    INDEX `assets_funding_source_id_idx`(`funding_source_id`),
    PRIMARY KEY (`asset_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `asset_inspections` (
    `inspection_id` INTEGER NOT NULL AUTO_INCREMENT,
    `asset_id` INTEGER NOT NULL,
    `inspected_by_id` INTEGER NOT NULL,
    `inspected_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `photo` LONGTEXT NULL,
    `condition` ENUM('PERFECT', 'OPERATIONAL', 'MINOR DRIFT', 'DEGRADED', 'CRITICAL DEFECT') NOT NULL,
    `remarks` VARCHAR(255) NULL,
    `type` ENUM('INITIAL', 'LOAN_RELEASE', 'RETURN', 'MAINTENANCE', 'RECOVERY', 'ROUTINE', 'RETIREMENT', 'SELF_REPORT') NOT NULL,
    `health_score` TINYINT UNSIGNED NULL,
    `missing_accessories` VARCHAR(255) NULL,

    INDEX `asset_inspections_asset_id_idx`(`asset_id`),
    INDEX `asset_inspections_inspected_by_id_idx`(`inspected_by_id`),
    INDEX `asset_inspections_asset_id_inspected_at_idx`(`asset_id`, `inspected_at`),
    PRIMARY KEY (`inspection_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `asset_inspection_metrics` (
    `inspection_id` INTEGER NOT NULL,
    `metric_id` INTEGER NOT NULL,
    `value` DECIMAL(10, 2) NOT NULL,

    INDEX `asset_inspection_metrics_metric_id_idx`(`metric_id`),
    PRIMARY KEY (`inspection_id`, `metric_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `funding_sources` (
    `funding_source_id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,

    UNIQUE INDEX `funding_sources_name_key`(`name`),
    PRIMARY KEY (`funding_source_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `issue_types` (
    `issue_type_id` INTEGER NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `suggested_action` VARCHAR(255) NOT NULL,

    UNIQUE INDEX `issue_types_key_key`(`key`),
    PRIMARY KEY (`issue_type_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `metric_definitions` (
    `metric_id` INTEGER NOT NULL AUTO_INCREMENT,
    `metric_key` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `unit` VARCHAR(20) NOT NULL,
    `higher_is_better` BOOLEAN NOT NULL,

    UNIQUE INDEX `metric_definitions_metric_key_key`(`metric_key`),
    PRIMARY KEY (`metric_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `asset_categories` (
    `code` VARCHAR(30) NOT NULL,
    `label` VARCHAR(100) NOT NULL,
    `useful_life_years` INTEGER NOT NULL DEFAULT 5,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `asset_categories_label_key`(`label`),
    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `category_metrics` (
    `category` VARCHAR(30) NOT NULL,
    `metric_id` INTEGER NOT NULL,

    INDEX `category_metrics_metric_id_idx`(`metric_id`),
    PRIMARY KEY (`category`, `metric_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `research_centers` (
    `center_id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `short_code` VARCHAR(50) NOT NULL,
    `location` ENUM('MANILA', 'LAGUNA', 'MCKINLEY') NOT NULL,
    `head_user_id` INTEGER NULL,

    UNIQUE INDEX `research_centers_short_code_key`(`short_code`),
    UNIQUE INDEX `research_centers_head_user_id_key`(`head_user_id`),
    PRIMARY KEY (`center_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `role_id` INTEGER NOT NULL AUTO_INCREMENT,
    `role_name` ENUM('IT_ADMIN', 'ADRIC_DIRECTOR', 'ADRIC_SECRETARY', 'TSG_STAFF', 'RESEARCHER') NOT NULL,

    UNIQUE INDEX `roles_role_name_key`(`role_name`),
    PRIMARY KEY (`role_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_centers` (
    `user_centers_id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `center_id` INTEGER NOT NULL,

    INDEX `user_centers_center_id_idx`(`center_id`),
    INDEX `user_centers_user_id_idx`(`user_id`),
    UNIQUE INDEX `user_centers_user_id_center_id_key`(`user_id`, `center_id`),
    PRIMARY KEY (`user_centers_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_roles` (
    `user_role_id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `role_id` INTEGER NOT NULL,

    INDEX `user_roles_role_id_idx`(`role_id`),
    INDEX `user_roles_user_id_idx`(`user_id`),
    UNIQUE INDEX `user_roles_user_id_role_id_key`(`user_id`, `role_id`),
    PRIMARY KEY (`user_role_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `user_id` INTEGER NOT NULL AUTO_INCREMENT,
    `first_name` VARCHAR(255) NOT NULL,
    `last_name` VARCHAR(255) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    `id_number` INTEGER NULL,
    `user_img` LONGTEXT NULL,
    `user_type` ENUM('STUDENT', 'FACULTY', 'STAFF') NOT NULL,
    `account_status` ENUM('PENDING', 'ACTIVE', 'INACTIVE', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `status_decided_by_id` INTEGER NULL,
    `status_decided_at` DATETIME(0) NULL,
    `anonymized_at` DATETIME(0) NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    UNIQUE INDEX `users_id_number_key`(`id_number`),
    INDEX `users_status_decided_by_id_idx`(`status_decided_by_id`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `asset_loans` (
    `loan_id` INTEGER NOT NULL AUTO_INCREMENT,
    `asset_id` INTEGER NOT NULL,
    `borrower_id` INTEGER NOT NULL,
    `purpose` TEXT NOT NULL,
    `requested_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `return_by` DATE NOT NULL,
    `status` ENUM('PENDING_APPROVAL', 'PENDING_RELEASE', 'DECLINED', 'CANCELLED', 'ON_LOAN', 'RETURN_REQUESTED', 'RETURNED', 'ENDED_BY_MAINTENANCE', 'ENDED_BY_LOSS') NOT NULL DEFAULT 'PENDING_APPROVAL',
    `project_id` INTEGER NULL,
    `destination_center_id` INTEGER NULL,
    `destination_room` VARCHAR(100) NULL,
    `decided_by_id` INTEGER NULL,
    `decided_at` DATETIME(0) NULL,
    `decision_remarks` TEXT NULL,
    `released_by_id` INTEGER NULL,
    `released_at` DATETIME(0) NULL,
    `release_inspection_id` INTEGER NULL,
    `return_requested_at` DATETIME(0) NULL,
    `received_by_id` INTEGER NULL,
    `return_inspection_id` INTEGER NULL,
    `closed_at` DATETIME(0) NULL,
    `remarks` TEXT NULL,

    INDEX `asset_loans_asset_id_idx`(`asset_id`),
    INDEX `asset_loans_borrower_id_idx`(`borrower_id`),
    INDEX `asset_loans_asset_id_status_idx`(`asset_id`, `status`),
    INDEX `asset_loans_project_id_idx`(`project_id`),
    INDEX `asset_loans_destination_center_id_idx`(`destination_center_id`),
    INDEX `asset_loans_decided_by_id_idx`(`decided_by_id`),
    INDEX `asset_loans_released_by_id_idx`(`released_by_id`),
    INDEX `asset_loans_release_inspection_id_idx`(`release_inspection_id`),
    INDEX `asset_loans_received_by_id_idx`(`received_by_id`),
    INDEX `asset_loans_return_inspection_id_idx`(`return_inspection_id`),
    PRIMARY KEY (`loan_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `projects` (
    `project_id` INTEGER NOT NULL AUTO_INCREMENT,
    `project_code` VARCHAR(255) NOT NULL,
    `project_name` VARCHAR(255) NOT NULL,
    `project_leader` VARCHAR(255) NOT NULL,
    `center_id` INTEGER NOT NULL,
    `funding_source_id` INTEGER NULL,
    `start_date` DATE NOT NULL,
    `end_date` DATE NULL,

    UNIQUE INDEX `projects_project_code_key`(`project_code`),
    INDEX `fk_projects_center`(`center_id`),
    INDEX `projects_funding_source_id_idx`(`funding_source_id`),
    PRIMARY KEY (`project_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_tickets` (
    `ticket_id` INTEGER NOT NULL AUTO_INCREMENT,
    `created_by_id` INTEGER NOT NULL,
    `type` ENUM('BUG', 'ACCOUNT_ACCESS', 'QUESTION', 'OTHER') NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `description` TEXT NOT NULL,
    `status` ENUM('OPEN', 'IN_PROGRESS', 'RESOLVED', 'REJECTED') NOT NULL DEFAULT 'OPEN',
    `resolution_remarks` TEXT NULL,
    `resolved_by_id` INTEGER NULL,
    `resolved_at` DATETIME(0) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `user_tickets_created_by_id_idx`(`created_by_id`),
    INDEX `user_tickets_resolved_by_id_idx`(`resolved_by_id`),
    INDEX `user_tickets_status_idx`(`status`),
    PRIMARY KEY (`ticket_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `activity_log` (
    `log_id` INTEGER NOT NULL AUTO_INCREMENT,
    `actor_id` INTEGER NULL,
    `event_type` ENUM('LOGIN_SUCCESS', 'LOGIN_FAILURE', 'SIGNUP_APPROVED', 'SIGNUP_REJECTED', 'ROLE_CHANGED', 'LABS_CHANGED', 'HEAD_CHANGED', 'USER_DEACTIVATED', 'USER_REACTIVATED', 'USER_ANONYMIZED', 'TICKET_STATUS_CHANGED', 'ASSET_REGISTERED', 'ASSET_EDITED', 'ASSET_DELETED', 'ASSET_MARKED_MISSING', 'ASSET_FOUND', 'CLEARANCE_RECORD_PRINTED', 'PROJECT_CREATED', 'REFERENCE_DATA_CHANGED', 'PASSWORD_CHANGED') NOT NULL,
    `target_user_id` INTEGER NULL,
    `asset_id` INTEGER NULL,
    `details` VARCHAR(255) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `activity_log_actor_id_idx`(`actor_id`),
    INDEX `activity_log_target_user_id_idx`(`target_user_id`),
    INDEX `activity_log_asset_id_idx`(`asset_id`),
    INDEX `activity_log_event_type_created_at_idx`(`event_type`, `created_at`),
    PRIMARY KEY (`log_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `asset_remarks` (
    `remark_id` INTEGER NOT NULL AUTO_INCREMENT,
    `asset_id` INTEGER NOT NULL,
    `author_id` INTEGER NOT NULL,
    `remark_text` VARCHAR(500) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `deleted_by_id` INTEGER NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `asset_remarks_asset_id_idx`(`asset_id`),
    INDEX `asset_remarks_author_id_idx`(`author_id`),
    INDEX `asset_remarks_deleted_by_id_idx`(`deleted_by_id`),
    PRIMARY KEY (`remark_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `asset_retirements` ADD CONSTRAINT `fk_disposals_asset` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`asset_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_retirements` ADD CONSTRAINT `fk_disposals_user` FOREIGN KEY (`requested_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_retirements` ADD CONSTRAINT `asset_retirements_decided_by_id_fkey` FOREIGN KEY (`decided_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_retirements` ADD CONSTRAINT `asset_retirements_completed_by_id_fkey` FOREIGN KEY (`completed_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_retirements` ADD CONSTRAINT `asset_retirements_assessment_inspection_id_fkey` FOREIGN KEY (`assessment_inspection_id`) REFERENCES `asset_inspections`(`inspection_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_maintenance` ADD CONSTRAINT `fk_repairs_asset` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`asset_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_maintenance` ADD CONSTRAINT `fk_repairs_reporter` FOREIGN KEY (`reported_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_maintenance` ADD CONSTRAINT `asset_maintenance_received_by_id_fkey` FOREIGN KEY (`received_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_maintenance` ADD CONSTRAINT `asset_maintenance_completed_by_id_fkey` FOREIGN KEY (`completed_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_maintenance` ADD CONSTRAINT `asset_maintenance_issue_type_id_fkey` FOREIGN KEY (`issue_type_id`) REFERENCES `issue_types`(`issue_type_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_maintenance` ADD CONSTRAINT `asset_maintenance_trigger_inspection_id_fkey` FOREIGN KEY (`trigger_inspection_id`) REFERENCES `asset_inspections`(`inspection_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_maintenance` ADD CONSTRAINT `asset_maintenance_completion_inspection_id_fkey` FOREIGN KEY (`completion_inspection_id`) REFERENCES `asset_inspections`(`inspection_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `assets` ADD CONSTRAINT `assets_category_fkey` FOREIGN KEY (`category`) REFERENCES `asset_categories`(`code`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `assets` ADD CONSTRAINT `assets_center_id_fkey` FOREIGN KEY (`center_id`) REFERENCES `research_centers`(`center_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `assets` ADD CONSTRAINT `assets_project_id_fkey` FOREIGN KEY (`project_id`) REFERENCES `projects`(`project_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `assets` ADD CONSTRAINT `assets_funding_source_id_fkey` FOREIGN KEY (`funding_source_id`) REFERENCES `funding_sources`(`funding_source_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_inspections` ADD CONSTRAINT `fk_reports_asset` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`asset_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_inspections` ADD CONSTRAINT `fk_reports_user` FOREIGN KEY (`inspected_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_inspection_metrics` ADD CONSTRAINT `asset_inspection_metrics_inspection_id_fkey` FOREIGN KEY (`inspection_id`) REFERENCES `asset_inspections`(`inspection_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_inspection_metrics` ADD CONSTRAINT `asset_inspection_metrics_metric_id_fkey` FOREIGN KEY (`metric_id`) REFERENCES `metric_definitions`(`metric_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `category_metrics` ADD CONSTRAINT `category_metrics_category_fkey` FOREIGN KEY (`category`) REFERENCES `asset_categories`(`code`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `category_metrics` ADD CONSTRAINT `category_metrics_metric_id_fkey` FOREIGN KEY (`metric_id`) REFERENCES `metric_definitions`(`metric_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `research_centers` ADD CONSTRAINT `research_centers_head_user_id_fkey` FOREIGN KEY (`head_user_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_centers` ADD CONSTRAINT `fk_user_centers_center` FOREIGN KEY (`center_id`) REFERENCES `research_centers`(`center_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_centers` ADD CONSTRAINT `fk_user_centers_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `fk_user_roles_role` FOREIGN KEY (`role_id`) REFERENCES `roles`(`role_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `fk_user_roles_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_status_decided_by_id_fkey` FOREIGN KEY (`status_decided_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_loans` ADD CONSTRAINT `fk_loans_asset` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`asset_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_loans` ADD CONSTRAINT `fk_loans_borrower` FOREIGN KEY (`borrower_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_loans` ADD CONSTRAINT `asset_loans_project_id_fkey` FOREIGN KEY (`project_id`) REFERENCES `projects`(`project_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_loans` ADD CONSTRAINT `asset_loans_destination_center_id_fkey` FOREIGN KEY (`destination_center_id`) REFERENCES `research_centers`(`center_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_loans` ADD CONSTRAINT `asset_loans_decided_by_id_fkey` FOREIGN KEY (`decided_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_loans` ADD CONSTRAINT `asset_loans_released_by_id_fkey` FOREIGN KEY (`released_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_loans` ADD CONSTRAINT `asset_loans_received_by_id_fkey` FOREIGN KEY (`received_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_loans` ADD CONSTRAINT `asset_loans_release_inspection_id_fkey` FOREIGN KEY (`release_inspection_id`) REFERENCES `asset_inspections`(`inspection_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_loans` ADD CONSTRAINT `asset_loans_return_inspection_id_fkey` FOREIGN KEY (`return_inspection_id`) REFERENCES `asset_inspections`(`inspection_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `fk_projects_center` FOREIGN KEY (`center_id`) REFERENCES `research_centers`(`center_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `projects_funding_source_id_fkey` FOREIGN KEY (`funding_source_id`) REFERENCES `funding_sources`(`funding_source_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_tickets` ADD CONSTRAINT `user_tickets_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_tickets` ADD CONSTRAINT `user_tickets_resolved_by_id_fkey` FOREIGN KEY (`resolved_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `activity_log` ADD CONSTRAINT `activity_log_actor_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `activity_log` ADD CONSTRAINT `activity_log_target_user_id_fkey` FOREIGN KEY (`target_user_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `activity_log` ADD CONSTRAINT `activity_log_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`asset_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_remarks` ADD CONSTRAINT `asset_remarks_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`asset_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_remarks` ADD CONSTRAINT `asset_remarks_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `asset_remarks` ADD CONSTRAINT `asset_remarks_deleted_by_id_fkey` FOREIGN KEY (`deleted_by_id`) REFERENCES `users`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;
