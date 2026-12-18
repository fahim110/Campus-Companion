function normalize(value = "") {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

// Rank shared resources using selected courses, interests and recent activity.
export function rankResourceRecommendations(resources, { courses, interests, views, bookmarks }) {
  const selectedCourses = new Set(courses.map(({ id }) => id));
  const interestTerms = (interests || "").split(/[,\n]/).map(normalize).filter(Boolean).slice(0, 20);
  const activity = [...views, ...bookmarks].map(({ resource }) => resource);
  const activityCourses = new Set(activity.map(({ courseId }) => courseId).filter(Boolean));
  const activityTypes = new Set(activity.map(({ type }) => type));
  const viewedIds = new Set(views.map(({ resourceId }) => resourceId));
  const bookmarkedIds = new Set(bookmarks.map(({ resourceId }) => resourceId));

  return resources.filter(({ id }) => !bookmarkedIds.has(id)).map((resource) => {
    let score = 0;
    const reasons = [];
    const searchableText = normalize([resource.title, resource.description, resource.course?.code, resource.course?.name].filter(Boolean).join(" "));
    const matchedInterest = interestTerms.find((term) => searchableText.includes(term));

    if (selectedCourses.has(resource.courseId)) {
      score += 6;
      reasons.push(`Your course ${resource.course.code}`);
    }
    if (matchedInterest) {
      score += 4;
      reasons.push(`Matches your interest in ${matchedInterest}`);
    }
    if (resource.courseId && activityCourses.has(resource.courseId)) {
      score += 2;
      reasons.push(`Similar to resources you viewed or saved in ${resource.course.code}`);
    }
    if (activityTypes.has(resource.type)) {
      score += 1;
      reasons.push("Similar resource type to your recent activity");
    }
    if (viewedIds.has(resource.id)) score -= 3;

    return { resource, score, reason: reasons[0] || "Recently uploaded" };
  }).sort((a, b) => b.score - a.score || new Date(b.resource.createdAt) - new Date(a.resource.createdAt));
}
