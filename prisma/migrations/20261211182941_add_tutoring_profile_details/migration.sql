-- AlterTable
ALTER TABLE `tutoringrequest` ADD COLUMN `durationMinutes` INTEGER NULL,
    ADD COLUMN `meetingFormat` ENUM('ONLINE', 'IN_PERSON') NULL,
    ADD COLUMN `preferredDate` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `tutorprofile` ADD COLUMN `contactNumber` VARCHAR(30) NULL,
    ADD COLUMN `emailNotifications` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `introduction` TEXT NULL,
    ADD COLUMN `languages` TEXT NULL,
    ADD COLUMN `major` VARCHAR(150) NULL,
    ADD COLUMN `offersInPerson` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `offersOnline` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `publishedAt` DATETIME(3) NULL,
    ADD COLUMN `status` ENUM('DRAFT', 'PUBLISHED') NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN `universityName` VARCHAR(200) NULL,
    ADD COLUMN `yearOfStudy` ENUM('FRESHMAN', 'SOPHOMORE', 'JUNIOR', 'SENIOR', 'GRADUATE', 'OTHER') NULL,
    MODIFY `subjects` TEXT NULL,
    MODIFY `courses` TEXT NULL,
    MODIFY `expertise` TEXT NULL,
    MODIFY `experience` TEXT NULL,
    MODIFY `availability` TEXT NULL;

-- CreateIndex
CREATE INDEX `TutorProfile_status_idx` ON `TutorProfile`(`status`);
