import { describe, expect, it } from "vitest"
import {
  transformActivities,
  transformCommunity,
  transformCourses,
  transformPurchases,
  transformSpeakingBalance,
  transformSummary,
} from "./studentDashboardApi"

describe("ISS-13: learner dashboard community CTA targets", () => {
  it("points challenges, videos and articles at existing routes", () => {
    const data = transformCommunity({ data: {} })

    expect(data.challengesJoined.targetUrl).toBe("/workspace/reels")
    expect(data.publishedVideos.targetUrl).toBe("/workspace/reels")
    expect(data.publishedArticles.targetUrl).toBe("/workspace/profile?tab=home")
    expect(data.createdRooms.targetUrl).toBe("/workspace/rooms")
    expect(data.friends.targetUrl).toBe("/workspace/profile?tab=friends")
  })

  it("ignores the legacy /games and ?tab=posts destinations", () => {
    const data = transformCommunity({
      data: { participatedChallengesCount: 3, publishedPostsCount: 2 },
    })

    expect(data.challengesJoined.count).toBe(3)
    expect(data.challengesJoined.targetUrl).not.toBe("/games")
    expect(data.publishedArticles.targetUrl).not.toBe(
      "/workspace/profile?tab=posts",
    )
  })

  it("treats 'No Subscription' as inactive with empty planName", () => {
    const res = transformPurchases({
      data: {
        currentSubscriptionName: "No Subscription",
        subscriptionRemainingDays: null,
        vipPackagesBoughtCount: 1,
        voucherCount: 2,
        rewardPoints: 100,
      },
    })
    expect(res.subscription.isActive).toBe(false)
    expect(res.subscription.planName).toBe("")
    expect(res.subscription.planNameEn).toBe("")
  })

  it("maps UserActivityEventType codes like user_login_success to activityKey and drops raw 'Gần đây' from timeAgoEn", () => {
    const items = transformActivities({
      data: [
        {
          activityType: "UserLoginSuccess",
          activityTitle: "user_login_success",
          relativeTime: "Gần đây",
          occurredAt: "2026-08-01T10:00:00Z",
        },
      ],
    })
    expect(items).toHaveLength(1)
    expect(items[0].activityKey).toBe("user_login_success")
    expect(items[0].timeAgoEn).toBe("")
  })

  it("returns null speaking balance when the API has no real metrics", () => {
    expect(transformSpeakingBalance({ data: null })).toBeNull()
    expect(transformSpeakingBalance({})).toBeNull()
  })

  it("keeps nullable learner metrics null instead of coercing them to zero", () => {
    const summary = transformSummary({
      data: { speakingStreakDays: null, totalLearningHours: 4 },
    })
    expect(summary.speakingStreak.value).toBeNull()
    expect(summary.totalLearningHours.value).toBe(4)

    const community = transformCommunity({
      data: { friendsCount: 5, newFriendsCount: null, publishedPostsCount: null },
    })
    expect(community.friends.count).toBe(5)
    expect(community.friends.newFriendsDelta).toBeNull()
    expect(community.friends.newFriendsDeltaEn).toBeNull()
    expect(community.publishedArticles.count).toBeNull()
  })

  it("maps enrolled class status so ended classes can be badged in the dashboard", () => {
    const [finished, archived, teaching] = transformCourses({
      data: [
        { courseId: 1, classId: 11, classStatus: "finished" },
        { courseId: 2, classId: 12, classStatus: "ARCHIVED" },
        { courseId: 3, classId: 13, classStatus: null },
      ],
    })

    expect(finished.classStatus).toBe("FINISHED")
    expect(archived.classStatus).toBe("ARCHIVED")
    expect(teaching.classStatus).toBe("")
  })

  it("maps enrolled classes to the class workspace and keeps real attendance progress", () => {
    const courses = transformCourses({
      data: [
        {
          courseId: 8,
          classId: 9,
          courseName: "Lớp Giao Tiếp Phản Xạ K14",
          level: "B1",
          progressPercentage: 42.5,
          learnedDurationHours: 0,
        },
      ],
    })

    expect(courses).toHaveLength(1)
    expect(courses[0].targetUrl).toBe("/workspace/learning/class/9")
    expect(courses[0].progressPercent).toBe(42.5)
    expect(courses[0].title).toBe("Lớp Giao Tiếp Phản Xạ K14")
  })
})
