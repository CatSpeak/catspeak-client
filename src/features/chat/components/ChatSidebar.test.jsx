// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import ChatSidebar from "./ChatSidebar"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("./widget/ConversationItem", () => ({
  default: ({ conversation }) => (
    <div data-testid="conversation-item">
      {conversation.groupName ||
        conversation.friend?.username ||
        conversation.name}
    </div>
  ),
}))

const noop = () => {}

const renderSidebar = (conversations, selectedId = null) =>
  renderToStaticMarkup(
    <ChatSidebar
      conversations={conversations}
      currentUser={{}}
      selectedId={selectedId}
      onSelect={noop}
      searchQuery=""
      onSearchChange={noop}
      onNewChatClick={noop}
      isLoading={false}
    />,
  )

describe("ISS-02: ChatSidebar surfaces conversation load failures", () => {
  it("shows a retryable error instead of a fake empty list when the query fails", () => {
    const html = renderToStaticMarkup(
      <ChatSidebar
        conversations={[]}
        currentUser={{}}
        selectedId={null}
        onSelect={noop}
        searchQuery=""
        onSearchChange={noop}
        onNewChatClick={noop}
        isLoading={false}
        isError
        onRetry={noop}
      />,
    )

    expect(html).toContain("Không thể tải danh sách cuộc trò chuyện")
    expect(html).toContain("Thử lại")
    expect(html).not.toContain("No conversations found")
  })

  it("still shows the normal empty state when the query succeeded", () => {
    const html = renderToStaticMarkup(
      <ChatSidebar
        conversations={[]}
        currentUser={{}}
        selectedId={null}
        onSelect={noop}
        searchQuery=""
        onSearchChange={noop}
        onNewChatClick={noop}
        isLoading={false}
      />,
    )

    expect(html).toContain("No conversations found")
  })
})

describe("New group conversations stay in the sidebar", () => {
  it("keeps a group whose only message is a System message and no lastMessage", () => {
    const html = renderSidebar([
      {
        conversationId: 501,
        isGroup: true,
        groupName: "Nhóm lớp 12A",
        lastMessage: null,
        lastMessageType: "System",
        lastMessageTime: null,
      },
      {
        conversationId: 502,
        isGroup: false,
        friend: { username: "Empty Direct" },
        lastMessage: null,
        lastMessageType: null,
        lastMessageTime: null,
      },
    ])

    expect(html).toContain("Nhóm lớp 12A")
    expect(html).not.toContain("Empty Direct")
  })

  it("recognizes group shapes that only expose conversationType or type", () => {
    const html = renderSidebar([
      {
        conversationId: 503,
        conversationType: "Group",
        groupName: "Nhóm dự án",
        lastMessage: null,
      },
      {
        conversationId: 504,
        type: "group",
        groupName: "Nhóm câu lạc bộ",
        lastMessage: null,
      },
    ])

    expect(html).toContain("Nhóm dự án")
    expect(html).toContain("Nhóm câu lạc bộ")
  })

  it("renders all 4 Figma filter tabs (All, Community, Groups, Unread)", () => {
    const html = renderSidebar([
      {
        conversationId: 601,
        isGroup: false,
        friend: { username: "Alice" },
        lastMessage: "Hello",
        unreadCount: 2,
      },
    ])

    expect(html).toContain(">Tất cả<")
    expect(html).toContain(">Cộng đồng<")
    expect(html).toContain(">Nhóm<")
    expect(html).toContain(">Chưa đọc<")
  })
})
