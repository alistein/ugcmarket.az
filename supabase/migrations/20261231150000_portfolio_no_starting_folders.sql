-- A creator starts with "Hamısı" alone (founders, 2026-12-28). It and "Əməkdaşlıqlar" (every video made for a
-- brand) are made in code from the videos (src/lib/portfolio.ts), so neither is a row here.
--
-- 1. New creators no longer get the three starting folders.
drop trigger if exists creators_default_portfolio_folders on public.creators;
drop function if exists public.creator_default_portfolio_folders();
drop function if exists public.add_default_portfolio_folders(uuid);

-- 2. The ones nobody touched go: "Brendlər" and "Şəxsi" while empty, and "Ən yaxşı işlər" while it holds every
--    video of the creator (the same as "Hamısı"). Renamed, described or sorted by hand: it is theirs and stays.
--    The videos are not touched. An old link to "Ən yaxşı işlər" opens "Hamısı" (getFolderForViewer).
delete from public.portfolio_folders f
where f.description is null
  and (
    (f.kind = 'brands' and f.name = 'Brendlər' or f.kind = 'personal' and f.name = 'Şəxsi')
    and not exists (select 1 from public.portfolio_folder_items x where x.folder_id = f.id)
    or f.kind = 'best' and f.name = 'Ən yaxşı işlər'
    and not exists (
      select 1 from public.portfolio_items i
      where i.creator_id = f.creator_id
        and not exists (
          select 1 from public.portfolio_folder_items x
          where x.folder_id = f.id and x.portfolio_item_id = i.id))
  );
