"""Real Chromium MV3 bookmark history persistence.
Exercises the real hub sender, service-worker message handlers and chrome.storage.local.
No live provider requests are made; the receipts are deterministic fixture data.
"""
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

def launch_context(profile, p):
    return p.chromium.launch_persistent_context(
        profile, channel='chromium', headless=True,
        args=[
            '--disable-extensions-except=' + str(ROOT),
            '--load-extension=' + str(ROOT),
            '--no-sandbox',
            '--proxy-server=http://127.0.0.1:9',
            '--proxy-bypass-list=<-loopback>',
            '--disable-quic',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'
        ]
    )

def wait_worker(context, timeout=30000):
    workers = [worker for worker in context.service_workers if worker.url.endswith('/background.js')]
    if workers:
        return workers[0]
    with context.expect_event(
        'serviceworker',
        predicate=lambda worker: worker.url.endswith('/background.js'),
        timeout=timeout,
    ) as event:
        pass
    return event.value

with tempfile.TemporaryDirectory() as profile, sync_playwright() as p:
    context = launch_context(profile, p)
    try:
        workers = [worker for worker in context.service_workers if worker.url.endswith('/background.js')]
        if not workers:
            with context.expect_event('serviceworker', timeout=30000) as event:
                pass
            worker = event.value
        else:
            worker = workers[0]
        origin = worker.url.rsplit('/', 1)[0]
        worker.evaluate("""async () => {
            await recoveryStartup;
            await chrome.storage.local.set({historyEnabled:true});
        }""")

        hub = context.new_page()
        hub.goto(origin + '/resource/hub.html')
        hub.wait_for_load_state('domcontentloaded')
        task_id = 'm153-native-bookmark-history-00000001'
        site_id = 'native-fixture-site'
        outcome = hub.evaluate("""async ([taskId, siteId]) => {
            const targetRunId = JingSouIdentity.bookmarkTargetRunId(taskId, siteId);
            const targets = [{
                id:siteId, targetRunId, title:'Native fixture',
                url:'https://fixture.example/search?q=landscape', searchMode:'native'
            }];
            const start = await chrome.runtime.sendMessage({
                type:'bookmarkSearchHistoryStart', searchTaskId:taskId,
                query:'landscape', targets
            });
            const afterStart = (await chrome.storage.local.get('searchHistory')).searchHistory
                .find(row => row.id === taskId);
            const search = await chrome.runtime.sendMessage({
                type:'bookmarkSearchHistoryUpdate', searchTaskId:taskId,
                status:'completed',
                targets:[{id:siteId,targetRunId,searchMode:'native',status:'completed',errorCode:''}]
            });
            const afterSearch = (await chrome.storage.local.get('searchHistory')).searchHistory
                .find(row => row.id === taskId);
            const collection = await chrome.runtime.sendMessage({
                type:'bookmarkSearchCollectionUpdate', searchTaskId:taskId,
                targets:[{id:siteId,targetRunId,collectionStatus:'collected',itemCount:2}]
            });
            const afterCollection = (await chrome.storage.local.get('searchHistory')).searchHistory
                .find(row => row.id === taskId);

            const disabledTask = taskId + '-disabled';
            const disabledSite = siteId + '-disabled';
            const disabledRun = JingSouIdentity.bookmarkTargetRunId(disabledTask, disabledSite);
            await chrome.storage.local.set({historyEnabled:false});
            const disabled = await chrome.runtime.sendMessage({
                type:'bookmarkSearchHistoryStart', searchTaskId:disabledTask,
                query:'landscape',
                targets:[{id:disabledSite,targetRunId:disabledRun,title:'Disabled fixture',
                    url:'https://fixture.example/search',searchMode:'native'}]
            });
            const afterDisabled = (await chrome.storage.local.get('searchHistory')).searchHistory
                .some(row => row.id === disabledTask);
            await chrome.storage.local.set({historyEnabled:true});
            return {start,afterStart,search,afterSearch,collection,afterCollection,disabled,afterDisabled};
        }""", [task_id, site_id])

        assert outcome['start'].get('ok') and outcome['start'].get('recorded') is True, outcome
        assert outcome['afterStart']['status'] == 'started', outcome['afterStart']
        assert outcome['search'].get('ok') and outcome['search'].get('updated') is True, outcome
        assert outcome['afterSearch']['status'] == 'completed', outcome['afterSearch']
        assert outcome['collection'].get('ok') and outcome['collection'].get('updated') is True, outcome
        final = outcome['afterCollection']
        assert final['status'] == 'completed', final
        assert final['collectionStatus'] == 'collected', final
        assert final['collectionSucceededTargets'] == 1 and final['collectionAttemptedTargets'] == 1, final
        assert final['collectedCount'] == 2, final
        assert final['bookmarkTargets'][0]['collectionStatus'] == 'collected', final
        assert outcome['disabled'].get('historyDisabled') is True and outcome['disabled'].get('recorded') is False, outcome
        assert outcome['afterDisabled'] is False, outcome
        print('PASS native extension start/search/collection receipts; search and collection terminal states remain independent; disabled history performs no write', flush=True)

        hub.close()
        context.close()
        context = launch_context(profile, p)
        worker = wait_worker(context)
        origin = worker.url.rsplit('/', 1)[0]
        worker.evaluate("async () => { await recoveryStartup; }")
        verify = context.new_page()
        verify.goto(origin + '/resource/hub.html')
        verify.wait_for_load_state('domcontentloaded')
        persisted = verify.evaluate("""async taskId =>
            (await chrome.storage.local.get('searchHistory')).searchHistory.find(row => row.id === taskId)
        """, task_id)
        assert persisted and persisted['status'] == 'completed', persisted
        assert persisted['collectionStatus'] == 'collected' and persisted['collectedCount'] == 2, persisted
        assert persisted['bookmarkTargets'][0]['targetRunId'] == final['bookmarkTargets'][0]['targetRunId'], persisted
        print('PASS native chrome.storage.local bookmark receipts survive closing and reopening the real Chromium profile', flush=True)
        verify.close()
    finally:
        context.close()
