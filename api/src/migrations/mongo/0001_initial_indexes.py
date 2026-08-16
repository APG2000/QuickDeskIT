description = "Create initial indexes on messages, formsubmissions, and forms"

async def up(db) -> None:
    # ------------------------------------------------------------------
    # messages
    # ------------------------------------------------------------------
    await db["messages"].create_index(
        "ticketID",
        name="idx_messages_ticketID",
        background=True,
    )
    await db["messages"].create_index(
        "senderID",
        name="idx_messages_senderID",
        background=True,
    )

    # ------------------------------------------------------------------
    # formsubmissions
    # ------------------------------------------------------------------
    await db["formsubmissions"].create_index(
        "ticketID",
        name="idx_formsubmissions_ticketID",
        background=True,
    )
    await db["formsubmissions"].create_index(
        "userID",
        name="idx_formsubmissions_userID",
        background=True,
    )
    await db["formsubmissions"].create_index(
        [("organizationID", 1), ("serviceID", 1), ("categoryID", 1)],
        name="idx_formsubmissions_org_svc_cat",
        background=True,
    )

   
    await db["forms"].create_index(
        [("organizationID", 1), ("categoryID", 1)],
        name="idx_forms_org_cat",
        unique=True,
        background=True,
    )


async def down(db) -> None:

    for collection, index_name in [
        ("messages", "idx_messages_ticketID"),
        ("messages", "idx_messages_senderID"),
        ("formsubmissions", "idx_formsubmissions_ticketID"),
        ("formsubmissions", "idx_formsubmissions_userID"),
        ("formsubmissions", "idx_formsubmissions_org_svc_cat"),
        ("forms", "idx_forms_org_cat"),
    ]:
        try:
            await db[collection].drop_index(index_name)
        except Exception:  # noqa: BLE001
           
            import logging
            logging.getLogger(__name__).warning(
                "Could not drop index %s.%s — it may not exist.",
                collection,
                index_name,
            )