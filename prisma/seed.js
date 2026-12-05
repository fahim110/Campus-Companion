// Demo data for Campus Companion. Run with:  npx prisma db seed
// Safe to run more than once: it does nothing if users already exist.
// Demo password for every account: Password123!
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();
const days = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

async function main() {
  if ((await prisma.user.count()) > 0) {
    console.log("Database already has users. Seed skipped.");
    return;
  }

  const passwordHash = await bcrypt.hash("Password123!", 10);

  // ---- Courses
  const [cse220, cse221, cse471] = await Promise.all([
    prisma.course.create({ data: { code: "CSE220", name: "Data Structures", department: "CSE" } }),
    prisma.course.create({ data: { code: "CSE221", name: "Algorithms", department: "CSE" } }),
    prisma.course.create({ data: { code: "CSE471", name: "System Analysis and Design", department: "CSE" } }),
  ]);

  // ---- Users: 1 admin, 1 organizer, 4 students
  const admin = await prisma.user.create({
    data: { name: "Demo Admin", email: "admin@example.com", passwordHash, role: "ADMIN" },
  });
  const organizer = await prisma.user.create({
    data: {
      name: "Demo Organizer", email: "organizer@example.com", passwordHash, role: "ORGANIZER",
      organizerProfile: {
        create: {
          organizationName: "Computer Science Club", organizationType: "CLUB",
          isVerified: true, verifiedById: admin.id, verifiedAt: new Date(),
        },
      },
    },
  });
  const students = [];
  for (let i = 1; i <= 4; i++) {
    students.push(
      await prisma.user.create({
        data: {
          name: `Demo Student ${i}`, email: `student${i}@example.com`, passwordHash,
          role: "STUDENT", department: "CSE", interests: "algorithms, web development",
        },
      })
    );
  }
  const [s1, s2, s3, s4] = students;

  await prisma.userCourse.createMany({
    data: [
      { userId: s1.id, courseId: cse220.id }, { userId: s1.id, courseId: cse221.id },
      { userId: s2.id, courseId: cse221.id }, { userId: s3.id, courseId: cse471.id },
      { userId: s4.id, courseId: cse220.id },
    ],
  });

  // ---- Member 1: resources
  const resource = await prisma.resource.create({
    data: {
      uploaderId: s1.id, courseId: cse220.id, title: "CSE220 Midterm Notes",
      description: "Summary of linked lists, stacks and queues.", type: "LECTURE_NOTE",
      fileUrl: "https://example.com/files/cse220-midterm-notes.pdf",
      fileName: "cse220-midterm-notes.pdf", fileSize: 250000, mimeType: "application/pdf",
    },
  });
  await prisma.resourceBookmark.create({ data: { userId: s2.id, resourceId: resource.id } });
  await prisma.resourceFeedback.create({
    data: { userId: s2.id, resourceId: resource.id, rating: 5, comment: "Very clear notes." },
  });
  await prisma.resourceView.create({ data: { userId: s2.id, resourceId: resource.id } });

  // ---- Member 2: tutoring, ratings, discussion
  const tutor = await prisma.tutorProfile.create({
    data: {
      userId: s2.id, subjects: "Data Structures, Algorithms", courses: "CSE220, CSE221",
      expertise: "Problem solving", experience: "2 semesters as a lab TA",
      availability: "Sun-Tue 4-6 PM",
    },
  });
  const doneRequest = await prisma.tutoringRequest.create({
    data: {
      studentId: s3.id, tutorId: tutor.id, subject: "Graph algorithms", course: "CSE221",
      description: "Need help with BFS and DFS before the midterm", preferredTime: "Tuesday 5 PM",
      status: "COMPLETED",
    },
  });
  await prisma.tutoringRequest.create({
    data: {
      studentId: s4.id, tutorId: tutor.id, subject: "Linked lists", course: "CSE220",
      description: "Struggling with pointer logic", preferredTime: "Sunday 4 PM",
    },
  });
  await prisma.tutorRating.create({
    data: {
      requestId: doneRequest.id, studentId: s3.id, tutorId: tutor.id, rating: 5,
      comment: "Explained BFS and DFS clearly.",
    },
  });
  const question = await prisma.question.create({
    data: {
      courseId: cse221.id, authorId: s1.id, title: "When should I use BFS instead of DFS?",
      body: "I keep mixing them up in problems about shortest paths.",
    },
  });
  await prisma.answer.create({
    data: {
      questionId: question.id, authorId: s2.id, isAccepted: true,
      body: "Use BFS for shortest paths in unweighted graphs, because it explores level by level.",
    },
  });

  // ---- Member 3: opportunities
  const onCampus = await prisma.opportunity.create({
    data: {
      organizerId: organizer.id, scope: "ON_CAMPUS", category: "COMPETITION", isAcademic: true,
      title: "Inter-department Programming Contest", organizationName: "Computer Science Club",
      description: "Team-based programming contest open to all CSE students.",
      registrationUrl: "https://example.com/contest", deadline: days(14), startsAt: days(21),
      locationName: "BRAC University, Merul Badda, Dhaka", latitude: 23.7806, longitude: 90.4075, // approximate demo values
    },
  });
  const offCampus = await prisma.opportunity.create({
    data: {
      organizerId: organizer.id, scope: "OFF_CAMPUS", category: "SCHOLARSHIP", isAcademic: true,
      title: "Merit Scholarship 2027", organizationName: "Example Foundation",
      description: "Scholarship for undergraduate students with strong academic records.",
      registrationUrl: "https://example.com/scholarship", deadline: days(30),
    },
  });
  await prisma.opportunityEngagement.createMany({
    data: [
      { opportunityId: onCampus.id, userId: s1.id, type: "VIEW" },
      { opportunityId: onCampus.id, userId: s1.id, type: "SAVE" },
      { opportunityId: offCampus.id, userId: s2.id, type: "VIEW" },
      { opportunityId: offCampus.id, userId: s2.id, type: "REGISTRATION_CLICK" },
    ],
  });
  await prisma.savedOpportunity.create({
    data: { userId: s1.id, opportunityId: onCampus.id, status: "APPLIED", appliedAt: new Date() },
  });

  // ---- Member 4: tasks, calendar, reminders, portfolio
  const task = await prisma.task.create({
    data: {
      userId: s1.id, courseId: cse220.id, title: "Submit CSE220 assignment 2",
      dueAt: days(5), priority: "HIGH",
    },
  });
  await prisma.calendarEvent.createMany({
    data: [
      { userId: s1.id, title: task.title, startsAt: task.dueAt, source: "TASK", taskId: task.id },
      { userId: s1.id, title: onCampus.title, startsAt: days(21), source: "OPPORTUNITY", opportunityId: onCampus.id },
    ],
  });
  await prisma.reminder.create({
    data: {
      userId: s1.id, taskId: task.id, message: "CSE220 assignment 2 is due soon",
      remindAt: days(4), channel: "EMAIL",
    },
  });
  await prisma.achievement.create({
    data: {
      userId: s1.id, title: "Dean's List", category: "ACADEMIC", achievedOn: days(-90),
      description: "Placed on the Dean's List for the previous semester.",
    },
  });

  // ---- Moderation example
  await prisma.report.create({
    data: { reporterId: s4.id, resourceId: resource.id, reason: "Demo report: possible duplicate upload." },
  });
  await prisma.auditLog.create({
    data: { adminId: admin.id, action: "VERIFY_ORGANIZER", targetType: "User", targetId: organizer.id },
  });

  console.log("Seed complete. Demo accounts: admin@example.com, organizer@example.com, student1-4@example.com");
  console.log("Password for all demo accounts: Password123!");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
